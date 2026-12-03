#!/bin/bash
# Isolated operator fixture only; never included in an application image.
set -euo pipefail
umask 077

[[ -d "$TMPDIR" && ! -L "$TMPDIR" ]]
cookie_jar="$TMPDIR/youtube-account.cookies"
cp -- /run/secrets/youtube-cookies "$cookie_jar"
chmod 0600 "$cookie_jar"

# Let yt-dlp choose the current logged-in clients. The anonymous token pilot's
# forced mweb selection is unsuitable as an authenticated-session default.
arguments=()
for argument in "$@"; do
    if [[ "$argument" == 'youtube:player_client=mweb;fetch_pot=always' ]]; then
        arguments+=('youtube:fetch_pot=always')
    else
        arguments+=("$argument")
    fi
done

exec /usr/local/bin/yt-dlp --cookies "$cookie_jar" "${arguments[@]}"
