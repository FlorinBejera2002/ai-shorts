# Automatic YouTube verification tokens

Direct-link imports can opt into Proof of Origin tokens. The worker
image includes the checksum-pinned `bgutil-ytdlp-pot-provider` 2.0.2 plugin;
`YOUTUBE_AUTOMATIC_TOKENS=true` loads only that installed plugin and selects
`mweb` with `fetch_pot=always` for anonymous imports. The optional dedicated
account pool instead uses the logged-in client defaults; see
[account-session fallback](youtube-account-fallback.md). No paid proxy, runtime
package installation or downloader auto-update is added. The 2160p selection, 10 GB
media limit, scanner policy and private subprocess environment are unchanged.

The optional `docker-compose.youtube-tokens.yml` overlay runs the matching,
digest-pinned provider. It shares the worker's network namespace and listens
only on `127.0.0.1:4416`. There are no published ports or application secrets.
The provider receives the downloader's existing restricted HTTPS proxy, so
verification and media requests retain the same outbound route. The proxy also
allows only these exact token-service hosts when tokens are enabled:
`www.google.com`, `www.gstatic.com`, and `jnn-pa.googleapis.com`. All destinations
retain the existing public-IP/DNS-rebinding checks.

The provider fetches Google's verification challenge and runs its BotGuard
JavaScript to generate tokens. Its filesystem is read-only and its token cache
is in memory. Docker logging is disabled because upstream prints generated
tokens. Health checks use `/ping`, without printing tokens.

## Operator activation

Keep the flag false unless a real download has been verified from the intended
server. Merely loading the plugin or generating a token does not establish that
YouTube will permit the video download.

For a verified production candidate, set the flag in the private environment
file. `scripts/production-compose.sh` automatically includes the token overlay
when it is true, and the account overlay when `YOUTUBE_COOKIE_FILES` is nonempty.
The release archive includes both overlays. Worker deployment replaces the
sidecar together with its worker because their network namespace is shared.
The worker waits for the matching provider before polling jobs; deployment and
verification also check provider health. With the flag false and no account
files configured, the existing anonymous downloader behavior is preserved.

## Production verification on 2026-12-02

The isolated provider generated tokens successfully. yt-dlp loaded the pinned
plugin and retrieved player tokens for both `mweb` and `web_safari`, but YouTube
still returned `LOGIN_REQUIRED` and “Sign in to confirm you're not a bot” for
the public Blender 4K fixture (`OHOpb2fS-cM`). This establishes that token
generation alone did not resolve that production server's access challenge.
It does not prove that the IP is the only signal involved.

The token-enabled worker candidate also ran a real API-created YouTube job on
the production host, backed by an isolated `sneepcut_integration_test` database
and synthetic account. The provider generated a token through the application's
restricted HTTPS proxy. The downloader then received the same bot challenge;
there was no provider-connectivity or shared-library failure. The job failed
during downloading, so clip generation and Studio editing were **not verified**.
The candidate was not enabled in the live application. The Linux race suite,
`go vet ./...`, worker build and Compose overlay validation passed. Optional
network/database lanes skipped by the general suite are not counted as passes.

The upstream provider documents this limitation in its
[verification guidance](https://github.com/Brainicism/bgutil-ytdlp-pot-provider#verification).
The [yt-dlp PO Token Guide](https://github.com/yt-dlp/yt-dlp/wiki/PO-Token-Guide)
describes the provider mechanism and token lifecycle.
