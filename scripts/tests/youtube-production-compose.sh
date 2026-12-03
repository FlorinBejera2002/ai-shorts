#!/usr/bin/env bash
set -euo pipefail

repo_root=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
mkdir -p "$repo_root/.cache/tmp"
fixture=$(mktemp -d "$repo_root/.cache/tmp/youtube-compose-test.XXXXXX")
cleanup() {
  [[ "$fixture" == "$repo_root/.cache/tmp/youtube-compose-test."* ]] || exit 1
  rm -rf -- "$fixture"
}
trap cleanup EXIT
mkdir "$fixture/bin"
touch "$fixture/private.env"
export PRODUCTION_ENV_FILE="$fixture/private.env" COMPOSE_TEST_LOG="$fixture/commands"
export PATH="$fixture/bin:$PATH"
cat > "$fixture/bin/docker" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
printf '%s\t' "$@" >> "$COMPOSE_TEST_LOG"
printf '\n' >> "$COMPOSE_TEST_LOG"
if [[ "$1" == inspect ]]; then
  if [[ "${*: -1}" == fixture-youtube-tokens && "${FAIL_PROVIDER:-false}" == true ]]; then
    echo unhealthy
  else
    echo healthy
  fi
elif [[ " $* " == *' config --environment '* ]]; then
  printf 'YOUTUBE_AUTOMATIC_TOKENS=%s\nYOUTUBE_COOKIE_FILES=%s\n' "${TEST_TOKENS:-false}" "${TEST_ACCOUNTS:-}"
elif [[ " $* " == *' ps '* && "${*: -1}" != caddy ]]; then
  printf 'fixture-%s\n' "${*: -1}"
fi
MOCK
chmod +x "$fixture/bin/docker"
helper="$repo_root/scripts/production-compose.sh"

TEST_TOKENS=true TEST_ACCOUNTS=/run/secrets/youtube/accounts/one.txt bash "$helper" deploy workers
grep -q 'docker-compose.youtube-accounts.yml' "$COMPOSE_TEST_LOG"
grep -q 'docker-compose.youtube-tokens.yml' "$COMPOSE_TEST_LOG"
removed=$(grep -n $'rm\t--stop\t--force\tyoutube-tokens' "$COMPOSE_TEST_LOG" | cut -d: -f1)
worker=$(grep -n $'up\t-d\t--no-deps\t--force-recreate\tworker' "$COMPOSE_TEST_LOG" | cut -d: -f1)
provider=$(grep -n $'up\t-d\t--no-deps\tyoutube-tokens' "$COMPOSE_TEST_LOG" | cut -d: -f1)
[[ "$removed" -lt "$worker" && "$worker" -lt "$provider" ]]

: > "$COMPOSE_TEST_LOG"
TEST_TOKENS=false TEST_ACCOUNTS= bash "$helper" deploy workers
! grep -q 'docker-compose.youtube-' "$COMPOSE_TEST_LOG"
! grep -q $'rm\t--stop' "$COMPOSE_TEST_LOG"

: > "$COMPOSE_TEST_LOG"
if TEST_TOKENS=true TEST_ACCOUNTS= FAIL_PROVIDER=true bash "$helper" deploy workers; then
  echo 'Unhealthy provider was accepted' >&2; exit 1
fi
if TEST_TOKENS=invalid bash "$helper" config workers; then
  echo 'Invalid token flag was accepted' >&2; exit 1
fi
echo 'YouTube production deployment selection, replacement order and health checks passed.'
