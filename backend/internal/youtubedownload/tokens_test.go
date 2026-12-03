package youtubedownload

import (
	"context"
	"path/filepath"
	"testing"
)

func TestAutomaticTokensUseOnlyInstalledPluginAndPrivateProvider(t *testing.T) {
	for _, enabled := range []bool{false, true} {
		check := `case "$*" in *'--plugin-dirs /opt/youtube/plugins'*) exit 61;; esac`
		if enabled {
			check = `case "$*" in *'--plugin-dirs /opt/youtube/plugins'*'youtubepot-bgutilhttp:base_url=http://127.0.0.1:4416'*'youtube:player_client=mweb;fetch_pot=always'*) ;; *) exit 62;; esac`
		}
		cfg := fakeDownloader(t, `{"id":"aqz-KE-bpKQ","duration":30,"height":2160}`, check+`; printf media > source.mp4`)
		cfg.AutomaticTokens = enabled
		if err := Download(context.Background(), cfg, "https://youtu.be/aqz-KE-bpKQ", filepath.Join(t.TempDir(), "video.mp4")); err != nil {
			t.Fatalf("tokens=%v: %v", enabled, err)
		}
	}
}

func TestTokenDestinationsRemainNarrowAndOptIn(t *testing.T) {
	for _, host := range []string{"www.google.com", "www.gstatic.com", "jnn-pa.googleapis.com"} {
		if allowedDestination(host, false) || !allowedDestination(host, true) {
			t.Fatalf("unexpected token destination policy: %s", host)
		}
	}
	for _, host := range []string{"localhost", "127.0.0.1", "accounts.google.com", "storage.googleapis.com", "evil.gstatic.com", "www.google.com.evil.invalid", "jnn-pa.googleapis.com.evil.invalid"} {
		if allowedDestination(host, true) {
			t.Fatalf("unexpected token destination allowed: %s", host)
		}
	}
	if !allowedDestination("rr1.googlevideo.com", true) || !allowedDestination("www.youtube.com", false) {
		t.Fatal("existing YouTube destinations rejected")
	}
}
