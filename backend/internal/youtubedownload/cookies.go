package youtubedownload

import (
	"errors"
	"io"
	"os"
	"path/filepath"
	"runtime"
	"strconv"
	"strings"
	"time"
)

var errCookieSessionRejected = errors.New("YouTube account session rejected")

// Account files are operator-managed secrets. They are never supplied by an API
// request, downloaded into media storage, or inherited through the child env.
func readAccountCookies(path string, now time.Time) ([]byte, error) {
	if !filepath.IsAbs(path) {
		return nil, errors.New("invalid YouTube account file")
	}
	before, err := os.Lstat(path)
	if err != nil || !before.Mode().IsRegular() || before.Size() > 1<<20 || runtime.GOOS != "windows" && before.Mode().Perm()&0077 != 0 {
		return nil, errors.New("YouTube account file unavailable")
	}
	file, err := os.Open(path)
	if err != nil {
		return nil, errors.New("YouTube account file unavailable")
	}
	defer file.Close()
	after, err := file.Stat()
	if err != nil || !os.SameFile(before, after) {
		return nil, errors.New("YouTube account file changed")
	}
	data, err := io.ReadAll(io.LimitReader(file, (1<<20)+1))
	if err != nil {
		return nil, errors.New("YouTube account file unreadable")
	}
	defer clear(data)
	return accountCookies(data, now.Unix())
}

func accountCookies(data []byte, now int64) ([]byte, error) {
	if len(data) == 0 || len(data) > 1<<20 {
		return nil, errors.New("invalid YouTube cookie export")
	}
	text := strings.TrimPrefix(string(data), "\ufeff")
	if !strings.HasPrefix(text, "# Netscape HTTP Cookie File") && !strings.HasPrefix(text, "# HTTP Cookie File") {
		return nil, errors.New("invalid YouTube cookie export")
	}
	var rows []string
	login, signing := false, false
	for _, line := range strings.Split(strings.ReplaceAll(text, "\r\n", "\n"), "\n") {
		if line == "" || strings.HasPrefix(line, "#") && !strings.HasPrefix(line, "#HttpOnly_") {
			continue
		}
		fields := strings.Split(line, "\t")
		if len(fields) != 7 || strings.ContainsAny(line, "\r\x00") {
			return nil, errors.New("invalid YouTube cookie export")
		}
		domain := strings.ToLower(strings.TrimPrefix(strings.TrimPrefix(fields[0], "#HttpOnly_"), "."))
		if domain != "youtube.com" && !strings.HasSuffix(domain, ".youtube.com") {
			return nil, errors.New("YouTube-only cookie export required")
		}
		expires, err := strconv.ParseInt(fields[4], 10, 64)
		if err != nil || expires < 0 || !strings.HasPrefix(fields[2], "/") || fields[5] == "" ||
			(fields[1] != "TRUE" && fields[1] != "FALSE") || (fields[3] != "TRUE" && fields[3] != "FALSE") {
			return nil, errors.New("invalid YouTube cookie export")
		}
		if expires != 0 && expires <= now {
			continue
		}
		if (domain == "youtube.com" || domain == "www.youtube.com") && fields[6] != "" {
			switch fields[5] {
			case "LOGIN_INFO":
				login = true
			case "SAPISID", "__Secure-1PAPISID", "__Secure-3PAPISID":
				signing = true
			}
		}
		rows = append(rows, line)
	}
	// This matches yt-dlp's authentication check. A leftover SID/SAPISID alone
	// does not establish a current login after YouTube rotates a session.
	if !login || !signing {
		return nil, errors.New("YouTube account session needs refresh")
	}
	return []byte("# Netscape HTTP Cookie File\n" + strings.Join(rows, "\n") + "\n"), nil
}

func rejectedAccountSession(diagnostic string) bool {
	text := strings.ToLower(diagnostic)
	// An explicit cookie rejection permits fallback; a generic bot challenge
	// does not. Rate limits and HTTP access errors always stop the job.
	for _, shared := range []string{"too many requests", "http error 429", "http error 403"} {
		if strings.Contains(text, shared) {
			return false
		}
	}
	return strings.Contains(text, "youtube account cookies are no longer valid") || strings.Contains(text, "youtube cookies are no longer valid")
}
