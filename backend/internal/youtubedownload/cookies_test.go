package youtubedownload

import (
	"context"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
	"time"
)

func testAccount(t *testing.T, name string) string {
	t.Helper()
	path := filepath.Join(t.TempDir(), "account.txt")
	data := "# Netscape HTTP Cookie File\n.youtube.com\tTRUE\t/\tTRUE\t0\tLOGIN_INFO\tsynthetic-login\n.youtube.com\tTRUE\t/\tTRUE\t0\tSAPISID\t" + name + "\n"
	if err := os.WriteFile(path, []byte(data), 0600); err != nil {
		t.Fatal(err)
	}
	return path
}

func cookieDownloader(t *testing.T, behavior string) Config {
	t.Helper()
	if runtime.GOOS == "windows" {
		t.Skip("POSIX subprocess fixture runs in Linux worker checks")
	}
	path := filepath.Join(t.TempDir(), "downloader")
	text := `#!/bin/sh
set -eu
all="$*"
jar=''
while [ "$#" -gt 0 ]; do
 if [ "$1" = --cookies ]; then jar="$2"; fi
 shift
done
[ -n "$jar" ] && [ "$(stat -c %a "$jar")" = 600 ]
[ "$(dirname "$jar")" != "$HOME" ]
case "$all" in *'youtube:player_client=mweb'*) exit 80;; esac
` + behavior + `
case "$all" in
 *--dump-single-json*) printf '\n# session-update\n' >> "$jar"; printf '%s' '{"id":"aqz-KE-bpKQ","duration":30,"height":2160,"availability":"public"}';;
 *) grep -q session-update "$jar"; printf media > source.mp4;;
esac
`
	if err := os.WriteFile(path, []byte(text), 0700); err != nil {
		t.Fatal(err)
	}
	return Config{Executable: path, AutomaticTokens: true}
}

func TestCookieFallbackSkipsInvalidAndPreservesOnePrivateJar(t *testing.T) {
	bad := testAccount(t, "expired")
	data, _ := os.ReadFile(bad)
	data = []byte(strings.ReplaceAll(string(data), "\t0\t", "\t1\t"))
	_ = os.WriteFile(bad, data, 0600)
	good := testAccount(t, "synthetic-backup")
	original, _ := os.ReadFile(good)
	cfg := cookieDownloader(t, `grep -q synthetic-backup "$jar"`)
	cfg.CookieFiles = []string{bad, good}
	dir := t.TempDir()
	if err := Download(context.Background(), cfg, "https://youtu.be/aqz-KE-bpKQ", filepath.Join(dir, "source.mp4")); err != nil {
		t.Fatal(err)
	}
	after, _ := os.ReadFile(good)
	if string(after) != string(original) {
		t.Fatal("operator export was modified")
	}
	files, _ := os.ReadDir(dir)
	if len(files) != 1 || files[0].Name() != "source.mp4" {
		t.Fatal("private account or downloader files retained")
	}
}

func TestCookieFallbackForExplicitRejectionOnly(t *testing.T) {
	for _, shared := range []bool{false, true} {
		behavior := `if grep -q synthetic-primary "$jar"; then echo 'The provided YouTube account cookies are no longer valid.' >&2; exit 1; fi`
		if shared {
			behavior = `if grep -q synthetic-primary "$jar"; then echo 'Sign in to confirm you are not a bot. HTTP Error 429' >&2; exit 1; fi`
		}
		cfg := cookieDownloader(t, behavior)
		cfg.CookieFiles = []string{testAccount(t, "synthetic-primary"), testAccount(t, "synthetic-backup")}
		dir := t.TempDir()
		err := Download(context.Background(), cfg, "https://youtu.be/aqz-KE-bpKQ", filepath.Join(dir, "source.mp4"))
		if (err != nil) != shared {
			t.Fatalf("shared=%v: %v", shared, err)
		}
		if err != nil && strings.Contains(err.Error(), "synthetic") {
			t.Fatal("private diagnostic escaped")
		}
	}
}

func TestCookieFallbackStopsOnMedia403AndCleansCredentials(t *testing.T) {
	marker := filepath.Join(t.TempDir(), "backup-used")
	cfg := cookieDownloader(t, `
if grep -q synthetic-backup "$jar"; then touch '`+strings.ReplaceAll(marker, "'", "'\"'\"'")+`'; exit 90; fi
case "$all" in *--dump-single-json*) ;; *) echo 'HTTP Error 403: Forbidden' >&2; exit 1;; esac`)
	cfg.CookieFiles = []string{testAccount(t, "synthetic-primary"), testAccount(t, "synthetic-backup")}
	dir := t.TempDir()
	err := Download(context.Background(), cfg, "https://youtu.be/aqz-KE-bpKQ", filepath.Join(dir, "source.mp4"))
	if err == nil || strings.Contains(err.Error(), "403") {
		t.Fatal("media failure was not sanitized")
	}
	if _, e := os.Stat(marker); !os.IsNotExist(e) {
		t.Fatal("media 403 triggered account fallback")
	}
	files, _ := os.ReadDir(dir)
	if len(files) != 0 {
		t.Fatal("private account files retained after failure")
	}
}

func TestCookieDownloadRejectsPrivateContentAndCleansOnCancellation(t *testing.T) {
	for _, cancel := range []bool{false, true} {
		behavior := `case "$all" in *--dump-single-json*) printf '%s' '{"id":"aqz-KE-bpKQ","duration":30,"height":2160,"availability":"private"}'; exit 0;; esac`
		if cancel {
			behavior = "sleep 10"
		}
		cfg := cookieDownloader(t, behavior)
		cfg.CookieFiles = []string{testAccount(t, "synthetic-primary")}
		ctx, stop := context.WithTimeout(context.Background(), 200*time.Millisecond)
		dir := t.TempDir()
		err := Download(ctx, cfg, "https://youtu.be/aqz-KE-bpKQ", filepath.Join(dir, "source.mp4"))
		stop()
		if err == nil {
			t.Fatal("private content or cancelled job accepted")
		}
		files, _ := os.ReadDir(dir)
		if len(files) != 0 {
			t.Fatal("private session retained")
		}
	}
}

func TestCookieExportRequiresCurrentYouTubeLoginAndSigningCookie(t *testing.T) {
	path := testAccount(t, "synthetic-account")
	data, _ := os.ReadFile(path)
	if _, err := accountCookies(data, time.Now().Unix()); err != nil {
		t.Fatal(err)
	}
	for _, invalid := range []string{
		strings.ReplaceAll(string(data), ".youtube.com", ".google.com"),
		strings.ReplaceAll(string(data), "LOGIN_INFO", "VISITOR_INFO1_LIVE"),
		strings.ReplaceAll(string(data), "SAPISID", "SID"),
		strings.ReplaceAll(string(data), "\t0\t", "\t1\t"),
		strings.ReplaceAll(string(data), ".youtube.com", ".youtube.com.evil.invalid"),
		string(data) + "\x00malformed",
	} {
		if _, err := accountCookies([]byte(invalid), time.Now().Unix()); err == nil {
			t.Fatal("unsafe or unauthenticated export accepted")
		}
	}
}

func TestCookieRejectionClassificationDoesNotRotateForSharedBlocks(t *testing.T) {
	for _, item := range []struct {
		text     string
		rejected bool
	}{
		{"The provided YouTube account cookies are no longer valid.", true},
		{"The provided YouTube account cookies are no longer valid. Sign in to confirm you're not a bot.", true},
		{"Sign in to confirm you're not a bot.", false},
		{"The provided YouTube account cookies are no longer valid. HTTP Error 429", false},
		{"HTTP Error 403: Forbidden", false},
	} {
		if rejectedAccountSession(item.text) != item.rejected {
			t.Fatal("incorrect account fallback classification")
		}
	}
}
