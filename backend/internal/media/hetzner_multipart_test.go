package media

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"errors"
	"fmt"
	"io"
	"net/http"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/aws/smithy-go"
)

// Keep real-provider opt-in and target validation separate from loopback tests.
func TestHetznerS3MultipartCompatibility(t *testing.T) {
	storage := hetznerS3ForTest(t)
	client := storage.client.(*s3.Client)
	wire := &multipartConditionTransport{base: client.Options().HTTPClient.(*http.Client).Transport}
	client.Options().HTTPClient.(*http.Client).Transport = wire
	ctx, cancel := context.WithTimeout(context.Background(), 8*time.Minute)
	defer cancel()
	root := "sneepcut-contract/" + rand.Text() + "/multipart"
	t.Logf("synthetic object prefix: %s", root)
	t.Cleanup(func() {
		cleanup, stop := context.WithTimeout(context.Background(), time.Minute)
		defer stop()
		if _, err := storage.DeletePrefix(cleanup, root); err != nil {
			t.Error(err)
		}
		objects, err := client.ListObjectsV2(cleanup, &s3.ListObjectsV2Input{Bucket: aws.String(storage.bucket), Prefix: aws.String(root + "/")})
		if err != nil || len(objects.Contents) != 0 {
			t.Errorf("owned object cleanup: %v", err)
		}
		pending, err := client.ListMultipartUploads(cleanup, &s3.ListMultipartUploadsInput{Bucket: aws.String(storage.bucket), Prefix: aws.String(root + "/")})
		if err != nil || len(pending.Uploads) != 0 {
			t.Errorf("owned multipart cleanup: %v", err)
		}
	})
	file, err := os.CreateTemp(t.TempDir(), "multipart-")
	if err != nil {
		t.Fatal(err)
	}
	defer file.Close()
	size := multipartThreshold + 123
	if err := file.Truncate(size); err != nil {
		t.Fatal(err)
	}
	for offset, content := range map[int64]string{0: "first", multipartPartSize: "middle", size - 4: "last"} {
		if _, err := file.WriteAt([]byte(content), offset); err != nil {
			t.Fatal(err)
		}
	}
	want := multipartFileDigest(t, file)
	t.Run("atomic_publication_full_hash_and_ranges", func(t *testing.T) {
		key := root + "/source.mp4"
		if err := storage.Save(ctx, file.Name(), key, "video/mp4"); err != nil {
			t.Fatal(err)
		}
		verifyMultipartDigest(t, ctx, storage, key, size, want)
		link, err := storage.SignedURL(ctx, key, time.Minute)
		if err != nil {
			t.Fatal(err)
		}
		for _, part := range []struct{ header, want string }{{"bytes=0-4", "first"}, {fmt.Sprintf("bytes=%d-%d", size-4, size-1), "last"}} {
			req, _ := http.NewRequestWithContext(ctx, http.MethodGet, link, nil)
			req.Header.Set("Range", part.header)
			response, err := http.DefaultClient.Do(req)
			if err != nil {
				t.Fatal(err)
			}
			body, err := io.ReadAll(io.LimitReader(response.Body, 32))
			response.Body.Close()
			if err != nil || response.StatusCode != 206 || string(body) != part.want {
				t.Fatalf("range %s: status=%d err=%v", part.header, response.StatusCode, err)
			}
		}
		if _, err := file.WriteAt([]byte("other"), 0); err != nil {
			t.Fatal(err)
		}
		err = storage.Save(ctx, file.Name(), key, "video/mp4")
		if len(wire.completions) < 2 || len(wire.publications) < 2 {
			t.Fatal("expected both unique completions and conditional reference publications")
		}
		for _, condition := range wire.completions {
			if condition != "*" {
				t.Fatalf("SDK omitted conditional completion header: %q", condition)
			}
		}
		for _, condition := range wire.publications {
			if condition != "*" {
				t.Fatalf("reference publication omitted atomic condition: %q", condition)
			}
		}
		t.Logf("ATOMIC_PUBLICATION completions=%d conditional_reference_puts=%d", len(wire.completions), len(wire.publications))
		verifyMultipartDigest(t, ctx, storage, key, size, want)
		var api smithy.APIError
		if !errors.As(err, &api) || api.ErrorCode() != "PreconditionFailed" {
			t.Fatalf("conditional publication must reject an existing object: %v", err)
		}
	})
	t.Run("concurrent_publications_keep_only_winner_payload", func(t *testing.T) {
		key := root + "/concurrent/source.mp4"
		type result struct {
			index int
			err   error
		}
		results := make(chan result, 3)
		digests := make([][32]byte, 3)
		for index := range 3 {
			source, err := os.CreateTemp(t.TempDir(), "writer-")
			if err != nil {
				t.Fatal(err)
			}
			if err = source.Truncate(size); err != nil {
				t.Fatal(err)
			}
			if _, err = source.WriteAt([]byte(fmt.Sprintf("writer-%d", index)), 0); err != nil {
				t.Fatal(err)
			}
			digests[index] = multipartFileDigest(t, source)
			name := source.Name()
			if err = source.Close(); err != nil {
				t.Fatal(err)
			}
			go func(index int) { results <- result{index, storage.Save(ctx, name, key, "video/mp4")} }(index)
		}
		winner := -1
		for range 3 {
			result := <-results
			if result.err == nil {
				if winner != -1 {
					t.Fatal("more than one writer published")
				}
				winner = result.index
			} else if !s3PreconditionFailed(result.err) {
				t.Fatal(result.err)
			}
		}
		if winner == -1 {
			t.Fatal("no writer published")
		}
		verifyMultipartDigest(t, ctx, storage, key, size, digests[winner])
		objects, err := client.ListObjectsV2(ctx, &s3.ListObjectsV2Input{Bucket: aws.String(storage.bucket), Prefix: aws.String(root + "/concurrent/")})
		if err != nil || len(objects.Contents) != 2 {
			t.Fatalf("winner reference/payload or loser cleanup: objects=%d err=%v", len(objects.Contents), err)
		}
		t.Log("ATOMIC_PUBLICATION competing_writers=3 accepted=1 losing_payloads_removed=true")
	})
	t.Run("legacy_object_is_not_overwritten", func(t *testing.T) {
		key := root + "/legacy/source.mp4"
		original := "retained legacy object"
		if _, err := client.PutObject(ctx, &s3.PutObjectInput{Bucket: aws.String(storage.bucket), Key: aws.String(key), Body: strings.NewReader(original), ContentType: aws.String("video/mp4"), IfNoneMatch: aws.String("*")}); err != nil {
			t.Fatal(err)
		}
		if err := storage.Save(ctx, file.Name(), key, "video/mp4"); !s3PreconditionFailed(err) {
			t.Fatalf("legacy overwrite allowed: %v", err)
		}
		verifyMultipartDigest(t, ctx, storage, key, int64(len(original)), sha256.Sum256([]byte(original)))
		objects, err := client.ListObjectsV2(ctx, &s3.ListObjectsV2Input{Bucket: aws.String(storage.bucket), Prefix: aws.String(root + "/legacy/")})
		if err != nil || len(objects.Contents) != 1 {
			t.Fatal("legacy losing payload not cleaned", err)
		}
	})
	t.Run("failed_part_aborts_remote_upload", func(t *testing.T) {
		probe := &multipartProviderFault{Client: client, failSecondPart: true}
		copy := *storage
		copy.client = probe
		if err := copy.Save(ctx, file.Name(), root+"/aborted.mp4", "video/mp4"); err == nil || probe.aborts != 1 {
			t.Fatalf("failed upload was not aborted: %v aborts=%d", err, probe.aborts)
		}
	})
	t.Run("lost_completion_reconciles_own_committed_object", func(t *testing.T) {
		probe := &multipartProviderFault{Client: client, loseCompletion: true}
		copy := *storage
		copy.client = probe
		key := root + "/ambiguous.mp4"
		if err := copy.Save(ctx, file.Name(), key, "video/mp4"); err != nil || !probe.completed || probe.aborts != 0 {
			t.Fatalf("own committed upload was not reconciled: %v", err)
		}
		verifyMultipartDigest(t, ctx, storage, key, size, multipartFileDigest(t, file))
	})
	t.Run("lost_reference_response_keeps_published_payload", func(t *testing.T) {
		probe := &multipartProviderFault{Client: client, losePublication: true}
		copy := *storage
		copy.client = probe
		key := root + "/lost-reference/source.mp4"
		if err := copy.Save(ctx, file.Name(), key, "video/mp4"); err != nil || !probe.published {
			t.Fatalf("publication reconciliation: %v", err)
		}
		verifyMultipartDigest(t, ctx, storage, key, size, multipartFileDigest(t, file))
	})
}

type multipartConditionTransport struct {
	base         http.RoundTripper
	mu           sync.Mutex
	completions  []string
	publications []string
}

func (p *multipartConditionTransport) RoundTrip(request *http.Request) (*http.Response, error) {
	if request.Method == http.MethodPost && request.URL.Query().Get("uploadId") != "" {
		p.mu.Lock()
		p.completions = append(p.completions, request.Header.Get("If-None-Match"))
		p.mu.Unlock()
	}
	if request.Method == http.MethodPut && request.Header.Get("X-Amz-Meta-Sneepcut-Ref-Version") == "1" {
		p.mu.Lock()
		p.publications = append(p.publications, request.Header.Get("If-None-Match"))
		p.mu.Unlock()
	}
	base := p.base
	if base == nil {
		base = http.DefaultTransport
	}
	return base.RoundTrip(request)
}

func multipartFileDigest(t *testing.T, file *os.File) [32]byte {
	t.Helper()
	hash := sha256.New()
	info, err := file.Stat()
	if err != nil {
		t.Fatal(err)
	}
	if _, err := io.Copy(hash, io.NewSectionReader(file, 0, info.Size())); err != nil {
		t.Fatal(err)
	}
	return [32]byte(hash.Sum(nil))
}

func verifyMultipartDigest(t *testing.T, ctx context.Context, storage *S3Storage, key string, size int64, want [32]byte) {
	t.Helper()
	link, err := storage.SignedURL(ctx, key, time.Minute)
	if err != nil {
		t.Fatal(err)
	}
	req, _ := http.NewRequestWithContext(ctx, http.MethodGet, link, nil)
	response, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	hash := sha256.New()
	n, err := io.Copy(hash, io.LimitReader(response.Body, size+1))
	if err != nil || response.StatusCode != 200 || n != size || [32]byte(hash.Sum(nil)) != want {
		t.Fatalf("full multipart readback: status=%d bytes=%d err=%v sha256=%x expected=%x", response.StatusCode, n, err, hash.Sum(nil), want)
	}
}

// Inject only a local failure; every successful operation still hits Hetzner.
type multipartProviderFault struct {
	*s3.Client
	failSecondPart, loseCompletion, completed bool
	losePublication, published                bool
	aborts                                    int
}

func (p *multipartProviderFault) PutObject(ctx context.Context, in *s3.PutObjectInput, options ...func(*s3.Options)) (*s3.PutObjectOutput, error) {
	out, err := p.Client.PutObject(ctx, in, options...)
	if err == nil && p.losePublication && aws.ToString(in.ContentType) == mediaReferenceType {
		p.published = true
		return nil, &smithy.GenericAPIError{Code: "RequestTimeout", Message: "synthetic lost reference response"}
	}
	return out, err
}

// Separate expensive opt-in: streamed bytes cross the single-PUT limit and
// exercise the application's full accepted YouTube size without memory buffering.
func TestHetznerS3MaximumSize(t *testing.T) {
	if os.Getenv("SNEEPCUT_HETZNER_MAX_SIZE_SMOKE") != "1" {
		t.Skip("explicit maximum-size transfer opt-in required")
	}
	storage := hetznerS3ForTest(t)
	ctx, cancel := context.WithTimeout(context.Background(), 25*time.Minute)
	defer cancel()
	root := "sneepcut-contract/" + rand.Text() + "/maximum-size"
	t.Logf("synthetic object prefix: %s", root)
	t.Cleanup(func() {
		cleanup, stop := context.WithTimeout(context.Background(), time.Minute)
		defer stop()
		if _, err := storage.DeletePrefix(cleanup, root); err != nil {
			t.Error(err)
		}
	})
	file, err := os.CreateTemp(t.TempDir(), "maximum-")
	if err != nil {
		t.Fatal(err)
	}
	defer file.Close()
	const size int64 = 10_000_000_000 // Matches the accepted YouTube download limit.
	if err = file.Truncate(size); err != nil {
		t.Fatal(err)
	}
	for offset, marker := range map[int64]string{0: "first", 5 << 30: "middle", size - 4: "last"} {
		if _, err = file.WriteAt([]byte(marker), offset); err != nil {
			t.Fatal(err)
		}
	}
	want := multipartFileDigest(t, file)
	key := root + "/source.mp4"
	started := time.Now()
	if err = storage.Save(ctx, file.Name(), key, "video/mp4"); err != nil {
		t.Fatal(err)
	}
	uploaded := time.Now()
	if got, err := storage.Size(ctx, key); err != nil || got != size {
		t.Fatalf("maximum size %d: %v", got, err)
	}
	verifyMultipartDigest(t, ctx, storage, key, size, want)
	t.Logf("MAXIMUM_TRANSFER bytes=%d upload_ms=%d readback_ms=%d full_sha256_verified=true", size, uploaded.Sub(started).Milliseconds(), time.Since(uploaded).Milliseconds())
}

func (p *multipartProviderFault) UploadPart(ctx context.Context, in *s3.UploadPartInput, options ...func(*s3.Options)) (*s3.UploadPartOutput, error) {
	if p.failSecondPart && aws.ToInt32(in.PartNumber) == 2 {
		return nil, errors.New("synthetic interruption after first remote part")
	}
	return p.Client.UploadPart(ctx, in, options...)
}

func (p *multipartProviderFault) CompleteMultipartUpload(ctx context.Context, in *s3.CompleteMultipartUploadInput, options ...func(*s3.Options)) (*s3.CompleteMultipartUploadOutput, error) {
	out, err := p.Client.CompleteMultipartUpload(ctx, in, options...)
	if err == nil && p.loseCompletion {
		p.completed = true
		return nil, &smithy.GenericAPIError{Code: "NoSuchUpload", Message: "synthetic lost completion response"}
	}
	return out, err
}

func (p *multipartProviderFault) AbortMultipartUpload(ctx context.Context, in *s3.AbortMultipartUploadInput, options ...func(*s3.Options)) (*s3.AbortMultipartUploadOutput, error) {
	p.aborts++
	return p.Client.AbortMultipartUpload(ctx, in, options...)
}
