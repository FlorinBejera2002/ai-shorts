// This test-only harness is mounted into the downloader package by the pilot
// runner. It is never compiled into the API or worker application.
package youtubedownload

import (
	"bytes"
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"strconv"
	"strings"
	"testing"
	"time"
)

// Reject an all-browser export instead of accepting unrelated account sessions.
func pilotCookies(data []byte, now int64) ([]byte, int, error) {
	if len(data) == 0 || len(data) > 1<<20 {
		return nil, 0, fmt.Errorf("invalid_cookie_size")
	}
	text := strings.TrimPrefix(string(data), "\ufeff")
	if !strings.HasPrefix(text, "# Netscape HTTP Cookie File") && !strings.HasPrefix(text, "# HTTP Cookie File") {
		return nil, 0, fmt.Errorf("invalid_cookie_format")
	}
	var kept []string
	login, signing := false, false
	for _, line := range strings.Split(strings.ReplaceAll(text, "\r\n", "\n"), "\n") {
		if line == "" || strings.HasPrefix(line, "#") && !strings.HasPrefix(line, "#HttpOnly_") {
			continue
		}
		fields := strings.Split(line, "\t")
		if len(fields) != 7 || strings.ContainsAny(line, "\r\x00") {
			return nil, 0, fmt.Errorf("invalid_cookie_format")
		}
		domain := strings.TrimPrefix(strings.TrimPrefix(fields[0], "#HttpOnly_"), ".")
		if domain != "youtube.com" && !strings.HasSuffix(domain, ".youtube.com") {
			return nil, 0, fmt.Errorf("non_youtube_cookie_rejected")
		}
		expires, err := strconv.ParseInt(fields[4], 10, 64)
		if err != nil || expires < 0 || !strings.HasPrefix(fields[2], "/") || fields[5] == "" || fields[6] == "" ||
			(fields[1] != "TRUE" && fields[1] != "FALSE") || (fields[3] != "TRUE" && fields[3] != "FALSE") {
			return nil, 0, fmt.Errorf("invalid_cookie_format")
		}
		if expires != 0 && expires <= now {
			continue
		}
		switch fields[5] {
		case "LOGIN_INFO":
			login = true
		case "SAPISID", "__Secure-1PAPISID", "__Secure-3PAPISID":
			signing = true
		}
		kept = append(kept, line)
	}
	if !login || !signing {
		return nil, 0, fmt.Errorf("no_current_account_session_cookie")
	}
	return []byte("# Netscape HTTP Cookie File\n" + strings.Join(kept, "\n") + "\n"), len(kept), nil
}

func pilotMediaURL(raw string) bool {
	u, err := url.Parse(raw)
	if err != nil || u.Scheme != "https" || u.User != nil || u.Fragment != "" || u.Port() != "" && u.Port() != "443" {
		return false
	}
	host := strings.ToLower(u.Hostname())
	return host == "googlevideo.com" || strings.HasSuffix(host, ".googlevideo.com")
}

type pilotFormat struct {
	URL        string            `json:"url"`
	Headers    map[string]string `json:"http_headers"`
	VideoCodec string            `json:"vcodec"`
	AudioCodec string            `json:"acodec"`
}

func pilotProbe(ctx context.Context, client *http.Client, format pilotFormat) (int, error) {
	if !pilotMediaURL(format.URL) {
		return 0, fmt.Errorf("unexpected_media_destination")
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, format.URL, nil)
	if err != nil {
		return 0, fmt.Errorf("invalid_media_request")
	}
	// Do not forward account cookies or arbitrary extractor headers to the CDN.
	for _, key := range []string{"User-Agent", "Referer", "Origin", "Accept-Language"} {
		if value := format.Headers[key]; len(value) <= 2048 {
			req.Header.Set(key, value)
		}
	}
	req.Header.Set("Range", "bytes=0-1023")
	response, err := client.Do(req)
	if err != nil {
		return 0, fmt.Errorf("media_network_unavailable")
	}
	defer response.Body.Close()
	if response.StatusCode != 200 && response.StatusCode != 206 {
		return 0, fmt.Errorf("media_access_denied_http_%d", response.StatusCode)
	}
	data, err := io.ReadAll(io.LimitReader(response.Body, 1024))
	if err != nil || len(data) < 64 {
		return 0, fmt.Errorf("media_response_incomplete")
	}
	// An HTTP 200 challenge page is not evidence that the video is readable.
	isMP4 := len(data) >= 12 && string(data[4:8]) == "ftyp"
	isWebM := len(data) >= 4 && bytes.Equal(data[:4], []byte{0x1a, 0x45, 0xdf, 0xa3})
	if !isMP4 && !isWebM {
		return 0, fmt.Errorf("media_response_is_not_mp4_or_webm")
	}
	return len(data), nil
}

func pilotFailure(err error) string {
	message := strings.ToLower(err.Error())
	switch {
	case strings.Contains(message, "confirm") && strings.Contains(message, "bot"):
		return "youtube_bot_challenge"
	case strings.Contains(message, "sign in") || strings.Contains(message, "login"):
		return "youtube_login_required"
	case strings.Contains(message, "failed to map") || strings.Contains(message, "shared libraries"):
		return "downloader_runtime_failed"
	default:
		return "youtube_metadata_unavailable"
	}
}

func TestCookiePilotNetwork(t *testing.T) {
	if os.Getenv("SNEEPCUT_COOKIE_PILOT") != "1" {
		t.Skip("credentialed pilot not requested")
	}
	result := map[string]any{"passed": false, "appAuthenticationChanged": false, "mediaBytesPerStreamMax": 1024}
	fail := func(category string) { result["failure"] = category; t.Error(category) }
	defer func() {
		data, _ := json.Marshal(result)
		fmt.Println("PILOT_RESULT " + string(data))
	}()
	ctx, cancel := context.WithTimeout(context.Background(), 90*time.Second)
	defer cancel()
	canonical, err := CanonicalURL(os.Getenv("SNEEPCUT_COOKIE_PILOT_URL"))
	if err != nil {
		fail("invalid_youtube_url")
		return
	}
	input := os.Getenv("SNEEPCUT_COOKIE_PILOT_FILE")
	stat, err := os.Lstat(input)
	if err != nil || !stat.Mode().IsRegular() || stat.Mode().Perm()&0077 != 0 || stat.Size() > 1<<20 {
		fail("cookie_file_must_be_private_regular_file_under_1_mib")
		return
	}
	data, err := os.ReadFile(input)
	if err != nil {
		fail("cookie_file_unreadable")
		return
	}
	filtered, count, err := pilotCookies(data, time.Now().Unix())
	if err != nil {
		fail(err.Error())
		return
	}
	root, err := os.MkdirTemp(os.Getenv("PROCESSING_TEMP_DIR"), "cookie-pilot-")
	if err != nil {
		fail("private_work_directory_unavailable")
		return
	}
	defer os.RemoveAll(root)
	media := filepath.Join(root, "media")
	if os.Mkdir(media, 0700) != nil || os.WriteFile(filepath.Join(root, "cookies.txt"), filtered, 0600) != nil {
		fail("private_cookie_copy_failed")
		return
	}
	tokens := os.Getenv("SNEEPCUT_COOKIE_PILOT_TOKENS") == "1"
	proxy, stop, err := startRestrictedProxy(ctx, tokens)
	if err != nil {
		fail("restricted_proxy_failed")
		return
	}
	defer stop()
	args := []string{"--ignore-config", "--no-plugin-dirs", "--no-cache-dir", "--no-remote-components", "--no-js-runtimes", "--js-runtimes", "node:/usr/local/bin/node", "--proxy", proxy, "--no-playlist", "--no-warnings", "--socket-timeout", "20", "--retries", "0", "--cookies", filepath.Join(root, "cookies.txt"), "--format", format}
	if tokens {
		args = append(args, "--plugin-dirs", "/opt/youtube/plugins", "--extractor-args", "youtubepot-bgutilhttp:base_url=http://127.0.0.1:4416", "--extractor-args", "youtube:fetch_pot=always")
	}
	args = append(args, "--dump-single-json", "--skip-download", "--", canonical)
	metadata, err := run(ctx, "/usr/local/bin/yt-dlp", args, media, false)
	if err != nil {
		fail(pilotFailure(err))
		return
	}
	var info struct {
		ID, Availability string
		Width, Height    int
		Duration         float64
		Formats          []pilotFormat     `json:"requested_formats"`
		Headers          map[string]string `json:"http_headers"`
		Age              int               `json:"age_limit"`
	}
	if json.Unmarshal(metadata, &info) != nil || !strings.HasSuffix(canonical, "v="+info.ID) || info.Duration <= 0 ||
		(info.Availability != "public" && info.Availability != "unlisted") || info.Age != 0 {
		fail("public_non_age_restricted_video_required")
		return
	}
	if info.Width < 3840 || info.Height <= 0 || info.Height > MaxHeight || len(info.Formats) != 2 {
		fail("separate_4k_video_and_audio_required")
		return
	}
	proxyURL, _ := url.Parse(proxy)
	transport := &http.Transport{Proxy: http.ProxyURL(proxyURL)}
	defer transport.CloseIdleConnections()
	client := &http.Client{Transport: transport, Timeout: 20 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	probes := make([]int, 0, len(info.Formats))
	hasVideo, hasAudio := false, false
	for _, selected := range info.Formats {
		if selected.Headers == nil {
			selected.Headers = info.Headers
		}
		hasVideo = hasVideo || selected.VideoCodec != "" && selected.VideoCodec != "none"
		hasAudio = hasAudio || selected.AudioCodec != "" && selected.AudioCodec != "none"
		n, probeErr := pilotProbe(ctx, client, selected)
		if probeErr != nil {
			fail(probeErr.Error())
			return
		}
		probes = append(probes, n)
	}
	if !hasVideo || !hasAudio {
		fail("video_and_audio_required")
		return
	}
	result["passed"], result["width"], result["height"], result["duration"] = true, info.Width, info.Height, info.Duration
	result["youtubeCookies"], result["mediaProbeBytes"] = count, probes
}

func TestCookiePilotFullDownload(t *testing.T) {
	if os.Getenv("SNEEPCUT_COOKIE_PILOT_FULL") != "1" {
		t.Skip("complete credentialed download not requested")
	}
	result := map[string]any{"passed": false, "fullDownload": true}
	defer func() { data, _ := json.Marshal(result); fmt.Println("PILOT_RESULT " + string(data)) }()
	root, err := os.MkdirTemp(os.Getenv("PROCESSING_TEMP_DIR"), "cookie-full-")
	if err != nil {
		t.Fatal("private full-download directory unavailable")
	}
	defer os.RemoveAll(root)
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Minute)
	defer cancel()
	dest := filepath.Join(root, "source.mp4")
	cfg := Config{CookieFiles: []string{os.Getenv("SNEEPCUT_COOKIE_PILOT_FILE")}, AutomaticTokens: os.Getenv("SNEEPCUT_COOKIE_PILOT_TOKENS") == "1"}
	if err = Download(ctx, cfg, os.Getenv("SNEEPCUT_COOKIE_PILOT_URL"), dest); err != nil {
		result["failure"] = err.Error()
		t.Error("complete YouTube download failed")
		return
	}
	output, err := exec.CommandContext(ctx, "ffprobe", "-v", "error", "-show_entries", "stream=codec_type,width,height", "-show_entries", "format=size,duration", "-of", "json", dest).Output()
	if err != nil {
		result["failure"] = "downloaded_media_probe_failed"
		t.Error("media probe failed")
		return
	}
	var info struct {
		Streams []struct {
			Type          string `json:"codec_type"`
			Width, Height int
		}
		Format struct {
			Size     string
			Duration string
		}
	}
	if json.Unmarshal(output, &info) != nil {
		t.Fatal("invalid media probe")
	}
	video, audio := false, false
	for _, stream := range info.Streams {
		if stream.Type == "video" && stream.Width >= 3840 && stream.Height > 0 && stream.Height <= MaxHeight {
			video = true
			result["width"], result["height"] = stream.Width, stream.Height
		}
		if stream.Type == "audio" {
			audio = true
		}
	}
	if !video || !audio {
		result["failure"] = "complete_4k_video_and_audio_required"
		t.Error("invalid downloaded source")
		return
	}
	result["passed"], result["bytes"], result["duration"], result["audio"] = true, info.Format.Size, info.Format.Duration, true
}

type pilotTransport func(*http.Request) (*http.Response, error)

func (f pilotTransport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestCookiePilotBoundedMediaProbe(t *testing.T) {
	media := make([]byte, 2<<20)
	copy(media[4:], "ftypisom")
	reader := bytes.NewReader(media)
	client := &http.Client{Transport: pilotTransport(func(r *http.Request) (*http.Response, error) {
		if r.Header.Get("Cookie") != "" || r.Header.Get("Authorization") != "" || r.Header.Get("Range") != "bytes=0-1023" {
			t.Fatal("probe leaked authentication or did not request a bounded range")
		}
		return &http.Response{StatusCode: 206, Body: io.NopCloser(reader)}, nil
	})}
	n, err := pilotProbe(context.Background(), client, pilotFormat{URL: "https://r1.googlevideo.com/video", Headers: map[string]string{"Cookie": "synthetic-private-value", "Authorization": "synthetic-private-value"}})
	if err != nil || n != 1024 || reader.Len() != (2<<20)-1024 {
		t.Fatal("probe read more than its byte budget")
	}
}

func TestCookiePilotRejectsHTMLWithSuccessfulStatus(t *testing.T) {
	client := &http.Client{Transport: pilotTransport(func(r *http.Request) (*http.Response, error) {
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader("<!doctype html>" + strings.Repeat("challenge", 20)))}, nil
	})}
	if _, err := pilotProbe(context.Background(), client, pilotFormat{URL: "https://r1.googlevideo.com/video"}); err == nil || err.Error() != "media_response_is_not_mp4_or_webm" {
		t.Fatal("challenge HTML was counted as a readable video")
	}
}

func TestCookiePilotValidation(t *testing.T) {
	valid := []byte("# Netscape HTTP Cookie File\r\n#HttpOnly_.youtube.com\tTRUE\t/\tTRUE\t0\tSAPISID\tsynthetic-value\r\n.youtube.com\tTRUE\t/\tTRUE\t0\tLOGIN_INFO\tsynthetic-login\r\n")
	got, count, err := pilotCookies(valid, 100)
	if err != nil || count != 2 || bytes.Contains(got, []byte("\r")) {
		t.Fatal("valid private YouTube export rejected")
	}
	for _, bad := range [][]byte{
		bytes.Replace(valid, []byte(".youtube.com"), []byte(".google.com"), 1),
		bytes.Replace(valid, []byte(".youtube.com"), []byte(".youtube.com.evil.invalid"), 1),
		bytes.Replace(valid, []byte("SAPISID"), []byte("VISITOR_INFO1_LIVE"), 1),
		bytes.Replace(valid, []byte("\t0\t"), []byte("\t99\t"), 1),
		[]byte("not a cookie export"), make([]byte, (1<<20)+1),
	} {
		if _, _, err := pilotCookies(bad, 100); err == nil {
			t.Fatal("unsafe, expired or unauthenticated cookie export accepted")
		}
	}
	for _, bad := range []string{"http://r.googlevideo.com/v", "https://googlevideo.com.evil.invalid/v", "https://user@r.googlevideo.com/v", "https://127.0.0.1/v", "https://r.googlevideo.com:8443/v"} {
		if pilotMediaURL(bad) {
			t.Fatal("unsafe media destination accepted")
		}
	}
	if !pilotMediaURL("https://r1.googlevideo.com/v") {
		t.Fatal("media destination rejected")
	}
}
