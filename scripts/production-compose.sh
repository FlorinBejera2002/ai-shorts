#!/usr/bin/env bash
set -euo pipefail

action=${1:-}
component=${2:-all}

case "$action" in
  config|build|deploy|status|verify) ;;
  *) echo "Unknown production action: $action" >&2; exit 2 ;;
esac
case "$component" in
  all|backend|frontend|admin|studio|api|workers|gateway) ;;
  *) echo "Unknown production component: $component" >&2; exit 2 ;;
esac

script_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
repo_root=$(cd "$script_dir/.." && pwd)
environment_file=${PRODUCTION_ENV_FILE:-$repo_root/.env.production.local}

if [[ ! -f "$environment_file" ]]; then
  echo "Missing production environment file: $environment_file" >&2
  exit 1
fi

compose=(
  docker compose
  --env-file "$environment_file"
  -f "$repo_root/docker-compose.production.yml"
)

# Let Compose parse the private dotenv file and shell overrides. Only select
# these two non-secret settings; never source the file or print its contents.
youtube_tokens=$("${compose[@]}" config --environment | sed -n 's/^YOUTUBE_AUTOMATIC_TOKENS=//p')
youtube_accounts=$("${compose[@]}" config --environment | sed -n 's/^YOUTUBE_COOKIE_FILES=//p')
case "$youtube_tokens" in
  true) compose+=(-f "$repo_root/docker-compose.youtube-tokens.yml") ;;
  false|"") ;;
  *) echo "YOUTUBE_AUTOMATIC_TOKENS must be true or false." >&2; exit 1 ;;
esac
if [[ -n "$youtube_accounts" ]]; then
  compose+=(-f "$repo_root/docker-compose.youtube-accounts.yml")
fi

config() {
  "${compose[@]}" config --quiet
  local caddy_id config_source=""
  local config_mount=()
  caddy_id=$("${compose[@]}" ps --all --quiet caddy)
  if [[ -n "$caddy_id" ]]; then
    # Private snippets live in Caddy's persistent /config mount, outside the
    # release archive. Read only that mount; do not inherit TLS data or the
    # running container's old top-level Caddyfile into the validator.
    config_source=$(docker inspect --format \
      '{{range .Mounts}}{{if eq .Destination "/config"}}{{if eq .Type "volume"}}{{.Name}}{{else}}{{.Source}}{{end}}{{end}}{{end}}' \
      "$caddy_id")
    if [[ -n "$config_source" ]]; then
      config_mount=(--volume "$config_source:/config:ro")
    fi
  fi
  if ! docker run --rm --network none \
    "${config_mount[@]}" \
    --volume "$repo_root/deploy/Caddyfile:/etc/caddy/Caddyfile:ro" \
    caddy:2-alpine \
    caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile; then
    if [[ -z "$config_source" ]] && grep -Eq '^[[:space:]]*import[[:space:]]+/config/' "$repo_root/deploy/Caddyfile"; then
      echo "Provision private /config imports in Caddy's persistent configuration mount before deploying." >&2
    fi
    return 1
  fi
}

build() {
  config
  case "$component" in
    all) "${compose[@]}" build ;;
    backend) "${compose[@]}" build migrate backend worker studio ;;
    frontend) "${compose[@]}" build frontend landing ;;
    admin) "${compose[@]}" build admin ;;
    studio) "${compose[@]}" build studio frontend ;;
    api) "${compose[@]}" build migrate backend ;;
    workers) "${compose[@]}" build migrate worker studio ;;
    gateway) "${compose[@]}" pull nginx caddy ;;
  esac
}

wait_for_health() {
  local service=$1
  local timeout_seconds=$2
  local container_id status
  container_id=$("${compose[@]}" ps -q "$service")
  if [[ -z "$container_id" ]]; then
    echo "No container found for $service." >&2
    return 1
  fi

  for ((attempt = 0; attempt < timeout_seconds / 2; attempt++)); do
    status=$(docker inspect --format \
      '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' \
      "$container_id")
    case "$status" in
      healthy|running) return 0 ;;
      exited|dead|unhealthy)
        echo "$service entered state $status." >&2
        "${compose[@]}" logs --tail=100 "$service" >&2
        return 1
        ;;
    esac
    sleep 2
  done

  echo "$service did not become healthy within ${timeout_seconds}s." >&2
  "${compose[@]}" logs --tail=100 "$service" >&2
  return 1
}

start_infrastructure() {
  "${compose[@]}" up -d postgres redis clamav
  wait_for_health postgres 120
  wait_for_health redis 120
  wait_for_health clamav 240
}

run_migrations() {
  "${compose[@]}" run --rm migrate
}

start_api() {
  "${compose[@]}" up -d --no-deps --force-recreate backend
  wait_for_health backend 120
  "${compose[@]}" up -d --no-deps --force-recreate nginx
}

start_workers() {
  wait_for_health studio 120
  if [[ "$youtube_tokens" == true ]]; then
    # A provider retains its worker's network namespace. Remove the old sidecar
    # before replacing the worker, then create it against the new container.
    "${compose[@]}" rm --stop --force youtube-tokens
  fi
  "${compose[@]}" up -d --no-deps --force-recreate \
    worker
  if [[ "$youtube_tokens" == true ]]; then
    "${compose[@]}" up -d --no-deps youtube-tokens
    wait_for_health youtube-tokens 120
  fi
}

start_frontend() {
  "${compose[@]}" up -d --no-deps --force-recreate frontend landing
  wait_for_health frontend 120
  wait_for_health landing 120
}

start_admin() {
  "${compose[@]}" up -d --no-deps --force-recreate admin
  wait_for_health admin 120
}

start_studio() {
  "${compose[@]}" up -d --no-deps --force-recreate studio
  wait_for_health studio 120
}

start_gateway() {
  "${compose[@]}" up -d --no-deps --force-recreate caddy
}

deploy() {
  config
  case "$component" in
    all)
      start_infrastructure
      run_migrations
      start_api
      start_studio
      start_frontend
      start_admin
      start_gateway
      start_workers
      ;;
    backend)
      start_infrastructure
      run_migrations
      start_api
      start_studio
      start_gateway
      start_workers
      ;;
    frontend)
      start_frontend
      start_gateway
      ;;
    admin)
      start_admin
      start_gateway
      ;;
    studio)
      # Attach the existing API to Studio's separate network if needed.
      "${compose[@]}" up -d --no-deps backend
      wait_for_health backend 120
      start_studio
      start_frontend
      start_gateway
      ;;
    api)
      start_infrastructure
      run_migrations
      start_api
      start_gateway
      ;;
    workers)
      start_infrastructure
      run_migrations
      if [[ -z "$("${compose[@]}" ps -q backend)" ]]; then
        start_api
      fi
      start_studio
      start_workers
      ;;
    gateway)
      "${compose[@]}" up -d nginx
      start_gateway
      ;;
  esac
}

verify_api() {
  "${compose[@]}" exec -T nginx nginx -t
  for attempt in {1..30}; do
    if curl --fail --silent --show-error \
      https://api.sneepcut.com/api/ready >/dev/null; then
      break
    fi
    if [[ "$attempt" == 30 ]]; then
      echo "The public API readiness check failed." >&2
      return 1
    fi
    sleep 2
  done

  local media_status
  media_status=$(curl --silent --output /dev/null --write-out '%{http_code}' \
    https://api.sneepcut.com/media/not-authorized.mp4)
  case "$media_status" in
    401|403) ;;
    *) echo "Unsigned media request returned unexpected HTTP $media_status." >&2; return 1 ;;
  esac
}

verify_workers() {
  wait_for_health studio 120
  if [[ "$youtube_tokens" == true ]]; then
    wait_for_health youtube-tokens 120
    "${compose[@]}" exec -T worker node -e \
      "fetch('http://127.0.0.1:4416/ping').then(async r=>{const x=await r.json();process.exit(r.ok&&x.version==='2.0.2'?0:1)}).catch(()=>process.exit(1))"
  fi
  "${compose[@]}" exec -T worker ffmpeg -version
  # Transcription is hosted; the worker keeps only the local voice detector.
  "${compose[@]}" exec -T worker test -x /usr/local/bin/whisper-vad-speech-segments
  "${compose[@]}" exec -T worker test -s /models/ggml-vad.bin
  "${compose[@]}" exec -T worker test -s /models/facefinder
  wait_for_health worker 30
}

verify_frontend() {
  "${compose[@]}" exec -T frontend wget -q --spider http://127.0.0.1:8080/
  "${compose[@]}" exec -T landing wget -q --spider http://127.0.0.1:8080/
}
verify_public_frontend() {
  local url
  # The static site serves / and /pricing; the web app serves /login.
  for url in https://sneepcut.com https://www.sneepcut.com https://sneepcut.com/pricing https://sneepcut.com/login; do
    curl --fail --silent --show-error --location --max-time 30 \
      --output /dev/null "$url"
  done
}

verify_admin() {
  "${compose[@]}" exec -T admin wget -q --spider http://127.0.0.1:8080/
  curl --fail --silent --show-error --max-time 30 --output /dev/null https://admin.sneepcut.com/
  local status
  status=$(curl --silent --output /dev/null --write-out '%{http_code}' --max-time 30 https://admin.sneepcut.com/api/admin/users)
  [[ "$status" == 401 ]] || { echo "Admin unauthenticated request returned HTTP $status" >&2; return 1; }
}

verify_studio() {
  curl --fail --silent --show-error --max-time 30 https://studio.sneepcut.com/health
  local status
  status=$(curl --silent --output /dev/null --write-out '%{http_code}' \
    --max-time 30 https://studio.sneepcut.com/sneepcut/projects)
  [[ "$status" == 401 ]] || { echo "Studio unauthenticated request returned HTTP $status" >&2; return 1; }
}

verify() {
  config
  case "$component" in
    all)
      verify_api
      verify_workers
      verify_frontend
      verify_public_frontend
      verify_studio
      verify_admin
      ;;
    backend) verify_api; verify_workers ;;
    frontend) verify_frontend ;;
    admin) verify_admin ;;
    studio) verify_studio; verify_frontend; verify_public_frontend ;;
    api) verify_api ;;
    workers) verify_workers ;;
    gateway) "${compose[@]}" exec -T nginx nginx -t ;;
  esac
  "${compose[@]}" ps -a
}

case "$action" in
  config) config ;;
  build) build ;;
  deploy) deploy ;;
  status) "${compose[@]}" ps -a ;;
  verify) verify ;;
esac
