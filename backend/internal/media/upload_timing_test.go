package media

import (
	"io"
	"strings"
	"testing"
)

func TestTimedReaderRemembersTheLastRead(t *testing.T) {
	reader := &timedReader{Reader: strings.NewReader("video")}
	data, err := io.ReadAll(reader)
	if err != nil || string(data) != "video" || reader.last.IsZero() {
		t.Fatalf("read %q, %v, last %v", data, err, reader.last)
	}
}
