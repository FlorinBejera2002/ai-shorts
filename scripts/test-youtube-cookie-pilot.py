#!/usr/bin/env python3
"""Run an isolated, credential-scoped YouTube access pilot on the Linux server.

This compiles a test-only harness beside the current downloader package. It does
not edit that package, restart services, create app jobs, or load app credentials.
"""

import argparse
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import tempfile
import time
import uuid


class PilotError(Exception):
    pass


def command(args, stage, timeout=300):
    result = subprocess.run(args, capture_output=True, text=True, timeout=timeout)
    if result.returncode:
        # Never echo command arguments, provider diagnostics, or cookie data.
        raise PilotError(stage)
    return result.stdout.strip()


def inspect(reference, kind="container"):
    return json.loads(command(["docker", kind, "inspect", reference], "docker_inspection_failed"))[0]


def remove_container(name):
    subprocess.run(["docker", "rm", "-f", name], capture_output=True)
    remaining = subprocess.run(
        ["docker", "ps", "-a", "--filter", "name=^/" + name + "$", "--format", "{{.Names}}"],
        capture_output=True, text=True,
    )
    return remaining.returncode == 0 and not remaining.stdout.strip()


def prepare_harness(source, scratch, fixture, package_root=None):
    build_image = "sneepcut-youtube-cookie-pilot-build"
    command(
        ["docker", "build", "--quiet", "--target", "build", "-t", build_image, str(source / "backend")],
        "test_compiler_build_failed", timeout=1800,
    )
    package = package_root or source / "backend/internal/youtubedownload"
    staged = scratch / "package"
    staged.mkdir(mode=0o755)
    staged.chmod(0o755)
    for path in package.glob("*.go"):
        if path.is_symlink():
            raise PilotError("unsafe_source_file")
        shutil.copyfile(path, staged / path.name)
        (staged / path.name).chmod(0o644)
    shutil.copyfile(fixture, staged / "cookie_pilot_test.go")
    (staged / "cookie_pilot_test.go").chmod(0o644)
    output = scratch / "output"
    output.mkdir(mode=0o755)
    output.chmod(0o755)
    command(
        ["docker", "run", "--rm", "--network", "none", "-e", "GOMAXPROCS=2",
         "-v", str(staged) + ":/src/internal/youtubedownload:ro", "-v", str(output) + ":/output",
         "--entrypoint", "go", build_image, "test", "-c", "-o", "/output/cookie-pilot.test", "./internal/youtubedownload"],
        "test_harness_compile_failed",
    )
    (output / "cookie-pilot.test").chmod(0o755)
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-root", default="/opt/sneepcut")
    parser.add_argument("--worker-container", default="sneepcut-production-worker-1")
    parser.add_argument("--worker-image", help="already built local candidate image; never pulled")
    parser.add_argument("--package-root", type=Path, help="operator-staged downloader package")
    parser.add_argument("--automatic-tokens", action="store_true", help="use private pinned token sidecar")
    parser.add_argument("--full-download", action="store_true", help="download and probe the entire 4K file")
    parser.add_argument("--cookies-file", help="private YouTube-only Netscape export outside the checkout")
    parser.add_argument("--url", default="https://www.youtube.com/watch?v=OHOpb2fS-cM")
    parser.add_argument("--check-only", action="store_true", help="offline parser/range tests; no account or network test")
    parser.add_argument("--report", type=Path, help="write sanitized JSON results")
    args = parser.parse_args()
    if os.name != "posix" or os.geteuid() != 0:
        parser.error("run on the Linux Docker host as root")
    source = Path(args.source_root).resolve(strict=True)
    if not str(source).startswith(("/opt/", "/srv/")) or not (source / "backend/go.mod").is_file():
        parser.error("source root must be a specific application checkout below /opt or /srv")
    if not args.check_only and not args.cookies_file:
        parser.error("provide --cookies-file or use --check-only")
    if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9_.-]*", args.worker_container):
        parser.error("invalid worker container name")
    cookie = None
    if args.cookies_file:
        cookie = Path(args.cookies_file)
        if not cookie.is_absolute() or cookie.is_symlink() or not cookie.is_file():
            parser.error("cookies must be an absolute regular file")
        cookie = cookie.resolve()
        if cookie.is_relative_to(source) or cookie.stat().st_size > 1 << 20:
            parser.error("keep the cookie export outside the checkout and under 1 MiB")
        if cookie.stat().st_mode & 0o077:
            parser.error("restrict the cookie export to its owner (chmod 600)")

    fixture = Path(__file__).parent / "fixtures/youtube-cookie-pilot_test.go"
    if not fixture.is_file():
        parser.error("pilot fixture is missing")
    os.umask(0o077)
    scratch_root = Path.home() / ".cache/tmp"
    scratch_root.mkdir(parents=True, exist_ok=True)
    scratch = Path(tempfile.mkdtemp(prefix="youtube-cookie-pilot-", dir=scratch_root))
    container_name = "sneepcut-cookie-pilot-" + uuid.uuid4().hex[:12]
    provider_name = container_name + "-tokens"
    report = {"passed": False, "credentialedTestRun": not args.check_only, "appAuthenticationChanged": False}
    try:
        worker = inspect(args.worker_container)
        if not worker["State"]["Running"]:
            raise PilotError("worker_not_running")
        image = inspect(args.worker_image, "image")["Id"] if args.worker_image else worker["Image"]
        output = prepare_harness(source, scratch, fixture, args.package_root)
        run = [
            "docker", "run", "--rm", "--name", container_name, "--read-only", "--user", "10001:10001",
            "--cap-drop", "ALL", "--security-opt", "no-new-privileges:true", "--ulimit", "core=0",
            "--pids-limit", "128", "--memory", "2g", "--cpus", "2",
            "--tmpfs", "/tmp:rw,noexec,size=64m,uid=10001,gid=10001,mode=1770",
            "-e", "PROCESSING_TEMP_DIR=/work", "-e", "TMPDIR=/work",
            "-v", str(output) + ":/pilot:ro",
        ]
        if args.full_download and not args.check_only:
            work = scratch / "work"
            work.mkdir(mode=0o700)
            os.chown(work, 10001, 10001)
            run += ["-v", str(work) + ":/work", "-e", "SNEEPCUT_COOKIE_PILOT_FULL=1"]
        else:
            run += ["--tmpfs", "/work:rw,exec,size=512m,uid=10001,gid=10001,mode=0700"]
        if args.check_only:
            run += ["--network", "none"]
        else:
            private_copy = scratch / "youtube.cookies"
            # The original operator file is preserved; only this private copy is mounted.
            with cookie.open("rb") as incoming, private_copy.open("xb") as outgoing:
                data = incoming.read((1 << 20) + 1)
                if len(data) > 1 << 20:
                    raise PilotError("cookie_file_too_large")
                outgoing.write(data)
            os.chown(private_copy, 10001, 10001)
            private_copy.chmod(0o400)
            run += [
                "-v", str(private_copy) + ":/run/secrets/youtube-cookies:ro",
                "-e", "SNEEPCUT_COOKIE_PILOT=1",
                "-e", "SNEEPCUT_COOKIE_PILOT_FILE=/run/secrets/youtube-cookies",
                "-e", "SNEEPCUT_COOKIE_PILOT_URL=" + args.url,
            ]
        selection = "^TestCookiePilotFullDownload$" if args.full_download and not args.check_only else "^TestCookiePilot"
        if args.automatic_tokens and not args.check_only:
            run += ["-d", "-e", "SNEEPCUT_COOKIE_PILOT_TOKENS=1", "--entrypoint", "sleep", image, "infinity"]
            command(run, "pilot_container_start_failed")
            command([
                "docker", "run", "-d", "--name", provider_name, "--network", "container:" + container_name,
                "--read-only", "--user", "1000:1000", "--cap-drop", "ALL", "--security-opt", "no-new-privileges:true",
                "--log-driver", "none", "--memory", "768m", "--pids-limit", "128",
                "--tmpfs", "/tmp:rw,noexec,uid=1000,gid=1000,mode=1770",
                "brainicism/bgutil-ytdlp-pot-provider:2.0.2@sha256:d7d34108b76e52c7d3b575fe9e797e4bf41c1b2a08f80c5292eff6f851ce8472",
                "--host", "127.0.0.1",
            ], "token_provider_start_failed")
            for _ in range(30):
                ping = subprocess.run(["docker", "exec", container_name, "node", "-e", "fetch('http://127.0.0.1:4416/ping').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"], capture_output=True, timeout=10)
                if ping.returncode == 0:
                    break
                time.sleep(1)
            else:
                raise PilotError("token_provider_unavailable")
            run = ["docker", "exec", container_name, "/pilot/cookie-pilot.test", "-test.run", selection, "-test.v"]
        else:
            run += ["--entrypoint", "/pilot/cookie-pilot.test", image, "-test.run", selection, "-test.v"]
        result = subprocess.run(run, capture_output=True, text=True, timeout=660 if args.full_download else 150)
        if args.check_only:
            if result.returncode:
                raise PilotError("offline_pilot_checks_failed")
            report.update(passed=True, offlineChecksPassed=True)
        else:
            markers = [line.removeprefix("PILOT_RESULT ") for line in result.stdout.splitlines() if line.startswith("PILOT_RESULT ")]
            if len(markers) != 1:
                raise PilotError("pilot_did_not_return_sanitized_result")
            report.update(json.loads(markers[0]))
            report["passed"] = result.returncode == 0 and report.get("passed") is True
        report["workerImage"] = image
        report["automaticTokensEnabled"] = args.automatic_tokens
        current = inspect(args.worker_container)
        if current["Id"] != worker["Id"] or current["State"]["StartedAt"] != worker["State"]["StartedAt"]:
            raise PilotError("application_worker_changed_during_pilot")
        report["applicationWorkerUnchanged"] = True
    except (PilotError, subprocess.TimeoutExpired) as error:
        report["failure"] = str(error) if isinstance(error, PilotError) else "pilot_timed_out"
    finally:
        report["providerRemoved"] = remove_container(provider_name)
        report["containerRemoved"] = remove_container(container_name)
        if scratch.parent != scratch_root or scratch.is_symlink():
            raise PilotError("unsafe_scratch_cleanup")
        if report["containerRemoved"] and report["providerRemoved"]:
            shutil.rmtree(scratch)
        else:
            # A bind mount can retain the private file after unlinking it.
            # Keep its owner-only staging available until Docker is reachable.
            report.update(passed=False, failure="pilot_container_cleanup_incomplete")
        report["privateCopiesRemoved"] = not scratch.exists()
    if args.report:
        args.report.write_text(json.dumps(report, indent=2) + "\n")
    print(json.dumps(report, indent=2))
    return 0 if report["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
