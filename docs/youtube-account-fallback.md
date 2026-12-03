# YouTube account-session fallback

`YOUTUBE_COOKIE_FILES` is an optional comma-separated list of one to three
distinct absolute Netscape cookie-file paths, in primary/backup order. It is an
operator setting, never an API field. Leaving it empty retains anonymous import.

Files must contain YouTube cookies only, with a current `LOGIN_INFO` and at least
one signing cookie (`SAPISID`, `__Secure-1PAPISID`, or `__Secure-3PAPISID`). Expired,
missing, guest-only and malformed exports are skipped. Linux files must be
regular, owner-only files readable by the worker's UID 10001. Symlinks and files
over 1 MiB are rejected. Keep them outside Git, build contexts, media and S3.
Mount the operator-managed secret directory read-only into the worker.
The optional `docker-compose.youtube-accounts.yml` overlay provides that mount;
set `YOUTUBE_ACCOUNT_SECRETS_DIR` to the host directory and `YOUTUBE_COOKIE_FILES`
to ordered paths below `/run/secrets/youtube/accounts` inside the container.
The directory must already exist and be traversable only by the worker's UID
10001; the overlay refuses to create a missing host directory. Keep both the
directory and its files owner-only. Token-enabled setups also include
`docker-compose.youtube-tokens.yml` and wait for its private provider health.

Each attempt makes a private writable copy outside the media-size walk. The same
jar is used for metadata and media download, including yt-dlp session updates.
The operator export remains unchanged, and the private copy is removed on
success, failure or cancellation. Cookie values, file paths and raw downloader
diagnostics are not exposed in app errors or logs.

## Approved fallback policy

The user selected expiry/rejection fallback on 2026-12-03:

- Try configured files in order; skip invalid/expired local exports.
- Advance when yt-dlp explicitly reports that the account cookies are no longer
  valid. Each configured account is considered at most once per job.
- A generic bot challenge, rate limit, media HTTP 403, cancellation, unavailable
  video or ordinary network error stops the job. Do not cycle accounts for it.
- Never switch accounts between metadata and media download.
- Keep imports restricted to public/unlisted, non-age-restricted videos. Using
  an operator session does not allow access to that account's private content.

The 4K selection, 10 GB video cap and upload antivirus policy are unchanged.
With automatic tokens enabled, authenticated downloads use yt-dlp's current
logged-in client defaults instead of the anonymous pilot's forced `mweb` client.
The optional private token provider still needs the matching Compose overlay.

## Production deployment

Set `YOUTUBE_AUTOMATIC_TOKENS=true`, `YOUTUBE_ACCOUNT_SECRETS_DIR` to the prepared
private host directory, and `YOUTUBE_COOKIE_FILES` to the ordered container
paths in the production environment file. The production Compose script selects
both overlays automatically; release archives include them. Its worker startup
waits for the private provider before polling jobs. Every worker replacement
also replaces the provider against the new worker's network namespace and
verifies its health. Run the normal release deployment for `workers` after
building and checking the reconciled source.

## Operator validation

The dedicated-account exports supplied on 2026-12-03 included unrelated sites;
only current YouTube cookies were copied privately to the server. Refreshed
exports were needed for accounts 2 and 3. Account 3 plus automatic tokens passed
the restricted 4K metadata and bounded MP4/WebM video/audio probes on Hetzner.
Accounts 1 and 2 initially returned HTTP 403 to the lightweight range probe, but
both subsequently passed complete native-downloader tests with automatic
tokens: 3840x1714, audio, 734.021 seconds, 520,521,133 bytes. Account 3 completed
the same full download through the API-created generation job. These full
downloads are the access evidence; the standalone HTTP probes did not reliably
represent the downloader's access. The tested order is account 3, then 1 and 2.
The API-created job completed real transcription and AI highlight selection,
then generated two clips and their clean variants: four 1920x1080 MP4 exports,
all with audio. The downloaded source was 4K; the selected clip output was 1080p.
Both projects opened through the app in Studio and played the actual 3840x1714
source windows. Frame seeking, a title edit surviving reload, stable session
renewal, two real thumbnail renders, and save/reopen from a fresh S3 cache passed.
Editing the first project's composition left the second project's state intact.

This pre-rollout validation used an isolated `sneepcut_integration_test` database and a
synthetic account on the production host, with private automatic tokens and no
paid proxy. At the end of that validation, the optional account pool was prepared
but not yet enabled for live app traffic. The tested worker image was
`sha256:345a35f20100fe44f455c6002da6909aacd59be8b7ed738d6c1c1718728ef695`.
Evidence is retained on the server under
`/opt/sneepcut-backups/youtube-accounts-20261203` and
`/opt/sneepcut-backups/youtube-cookie-pilot-20261203`.

Cookie exports still need operator refresh when YouTube invalidates them. The
three successful downloads establish current access, not permanent availability.
