# Isolated YouTube cookie pilot

This is an operator test, not application authentication support. It uses the
running worker image, its installed yt-dlp/Node tools and the downloader's
restricted HTTPS proxy. It does not restart services, enqueue jobs, call AI,
change feature flags, or write to media/Studio storage.

The pilot requests public, non-age-restricted 4K metadata, then reads at most
1,024 body bytes from each selected video/audio stream. It refuses redirects
and non-Google-video media destinations. Passing proves access to those small
ranges at that moment; it does not certify a complete large download or ongoing
cookie validity.

## First run without account credentials

Run on the Linux Docker host as root, with the script and adjacent fixture:

```sh
python3 scripts/test-youtube-cookie-pilot.py --check-only
```

This builds the test harness with the existing Go build cache, runs cookie
parser/domain/expiry checks and a bounded-media-read test with networking
disabled. The report explicitly says the credentialed test was not run.

## Dedicated account export

On this Windows computer, use these manual steps:

1. In Chrome, install [Get cookies.txt LOCALLY](https://chromewebstore.google.com/detail/get-cookiestxt-locally/cclelndahbckbenkjhflpdbgdldlbecc).
2. Open `chrome://extensions`, select the extension's **Details**, and enable
   **Allow in incognito**.
3. Open an Incognito window with `Ctrl+Shift+N` and sign into YouTube with an
   account dedicated to this test.
4. In the same tab, visit `https://www.youtube.com/robots.txt`. Close any other
   Incognito tabs.
5. Open the extension, choose **Netscape**, and export **youtube.com only**.
   Save it outside this Git checkout, for example
   `C:\Users\dumit\Downloads\sneepcut-youtube.cookies.txt`.
6. Close all Incognito windows without signing out. Send the operator only the
   full local file path; never paste the cookie contents into chat.

Use a dedicated account authorized for this test. Export only `youtube.com`
cookies in Netscape format using the
[upstream export instructions](https://github.com/yt-dlp/yt-dlp/wiki/Extractors#exporting-youtube-cookies).
The tool rejects other domains, guest-only exports and exports without a current
account-session cookie. It does not obtain cookies from your browser or accept
a Google OAuth client secret in place of cookies.

Keep the original export outside the Git checkout. On this computer, the
suggested location is
`C:\Users\dumit\Documents\Projects\Personal\ai-shorts-runtime\secrets\youtube-pilot.cookies.txt`.
Do not paste its contents into chat or put it in `.env`, a Docker build context,
an image, a Git commit or an S3 bucket. When transferring it to the server for
the test, use an owner-only file (`chmod 600`) in a private directory outside
`/opt/sneepcut`.

```sh
python3 scripts/test-youtube-cookie-pilot.py \
  --cookies-file /absolute/private/path/youtube-pilot.cookies.txt \
  --report /absolute/private/path/pilot-result.json
```

The default public fixture is the official Blender *Tears of Steel* 4K release.
`--url` may select another authorized public 4K source. The tool copies the
export into private staging, mounts that copy read-only into a temporary
container, and creates a writable per-test cookie jar on private tmpfs. yt-dlp
can update that jar without modifying the original export. Disposable copies,
compiled test files and the pilot container are removed in `finally`; the
operator's original file is preserved. Core dumps are disabled. The hardened
runtime keeps its root read-only and `/tmp` noexec.

Results contain only success/failure categories, dimensions, duration, cookie
count and bounded byte counts. Raw diagnostics, cookie values, account names
and signed media URLs are not printed or saved. Account cookies are used only
by the metadata downloader; they are not forwarded to the media CDN probe.

YouTube can still reject the server or its media requests with account cookies.
Upstream warns that using an account with yt-dlp can result in temporary or
permanent suspension. Do not enable shared cookie authentication in the app on
the strength of an offline check or a successful metadata request. Review the
actual media-range result and choose a separate application design first.
