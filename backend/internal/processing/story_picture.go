package processing

import (
	"bufio"
	"context"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"strconv"
	"strings"

	"sneepcut/backend-go/internal/story"
)

const (
	// A recording may carry a narrow dark edge on one side only; real black bars
	// come in pairs. A dark sky or stage is dark on one side or keeps changing.
	pictureEdgeShare  = .02
	picturePairShare  = .02
	pictureAgreement  = .5
	minPictureShare   = .3
	pictureSoftPixels = 2
	pictureFullDecode = 120.0
)

// pictureBox counts the working proxy's pixels; right and bottom are excluded.
type pictureBox struct{ left, top, right, bottom int }

// storyPicture finds the part of a recording that really shows something. Black
// bars recorded into the footage would otherwise stay in every framing. Nil
// keeps the whole recording.
func (p *Processor) storyPicture(ctx context.Context, dir, proxy string, info probeInfo, asset story.Asset) *story.Picture {
	if info.Width <= 0 || info.Height <= 0 || asset.Width <= 0 || asset.Height <= 0 {
		return nil
	}
	// The file name is relative because FFmpeg filters treat ":" in a path as a separator.
	report, err := os.CreateTemp(dir, "picture-*.txt")
	if err != nil {
		return nil
	}
	_ = report.Close()
	defer os.Remove(report.Name())
	var args []string
	rate := "2"
	if asset.Duration > pictureFullDecode {
		args, rate = append(args, "-skip_frame", "nokey"), "1/5"
	}
	args = append(args, "-i", proxy, "-map", "0:v:0", "-an",
		"-vf", "fps="+rate+":round=up,cropdetect=limit=24:round=2:skip=0:reset=1,metadata=mode=print:file="+filepath.Base(report.Name()), "-f", "null", "-")
	if p.ffmpeg(ctx, dir, args...) != nil {
		return nil
	}
	file, err := os.Open(report.Name())
	if err != nil {
		return nil
	}
	defer file.Close()
	var boxes []pictureBox
	var box pictureBox
	lines := bufio.NewScanner(file)
	for lines.Scan() {
		name, text, found := strings.Cut(strings.TrimPrefix(lines.Text(), "lavfi.cropdetect."), "=")
		value, e := strconv.Atoi(text)
		if !found || e != nil {
			continue
		}
		switch name {
		case "x1":
			box = pictureBox{left: value}
		case "x2":
			box.right = value + 1
		case "y1":
			box.top = value
		case "y2":
			// The last of the four edges; a black frame has no picture at all.
			if box.bottom = value + 1; box.right > box.left && box.bottom > box.top {
				boxes = append(boxes, box)
			}
		}
	}
	found, ok := steadyPicture(boxes, info.Width, info.Height)
	if !ok {
		return nil
	}
	scaleX, scaleY := float64(asset.Width)/float64(info.Width), float64(asset.Height)/float64(info.Height)
	return &story.Picture{
		X: studioRound(float64(found.left) * scaleX), Y: studioRound(float64(found.top) * scaleY),
		Width: studioRound(float64(found.right-found.left) * scaleX), Height: studioRound(float64(found.bottom-found.top) * scaleY),
	}
}

// steadyPicture is the area outside which no frame ever shows anything, when
// its edges belong to the recording and not to what was filmed.
func steadyPicture(boxes []pictureBox, width, height int) (pictureBox, bool) {
	if len(boxes) == 0 {
		return pictureBox{}, false
	}
	all := boxes[0]
	for _, box := range boxes[1:] {
		all = pictureBox{min(all.left, box.left), min(all.top, box.top), max(all.right, box.right), max(all.bottom, box.bottom)}
	}
	agree := 0
	near := func(a, b int) bool { return a-b <= 4 && b-a <= 4 }
	for _, box := range boxes {
		if near(box.left, all.left) && near(box.top, all.top) && near(box.right, all.right) && near(box.bottom, all.bottom) {
			agree++
		}
	}
	if float64(agree) < pictureAgreement*float64(len(boxes)) {
		return pictureBox{}, false
	}
	plausible := func(before, after, size int) bool {
		a, b, full := float64(before), float64(after), float64(size)
		return max(a, b) <= pictureEdgeShare*full || math.Abs(a-b) <= picturePairShare*full && full-a-b >= minPictureShare*full
	}
	if !plausible(all.left, width-all.right, width) || !plausible(all.top, height-all.bottom, height) {
		return pictureBox{}, false
	}
	whole := pictureBox{0, 0, width, height}
	if all == whole {
		return pictureBox{}, false
	}
	// Compression smears the edge of a bar into the picture.
	if all.left > 0 {
		all.left += pictureSoftPixels
	}
	if all.top > 0 {
		all.top += pictureSoftPixels
	}
	if all.right < width {
		all.right -= pictureSoftPixels
	}
	if all.bottom < height {
		all.bottom -= pictureSoftPixels
	}
	return all, true
}

// pictureFilter cuts recorded black bars off any rendition of a source.
func pictureFilter(asset story.Asset) string {
	if asset.Picture == nil || asset.Width <= 0 || asset.Height <= 0 {
		return ""
	}
	return cropFilter(studioCrop{X: asset.Picture.X, Y: asset.Picture.Y, Width: asset.Picture.Width, Height: asset.Picture.Height}, asset)
}

// cropFilter applies a crop in source pixels to a rendition of any size.
func cropFilter(crop studioCrop, asset story.Asset) string {
	w, h := float64(asset.Width), float64(asset.Height)
	return fmt.Sprintf("crop=iw*%.5f:ih*%.5f:iw*%.5f:ih*%.5f,", crop.Width/w, crop.Height/h, crop.X/w, crop.Y/h)
}
