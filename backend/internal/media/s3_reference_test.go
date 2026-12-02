package media

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/aws/aws-sdk-go-v2/service/s3/types"
	"github.com/aws/smithy-go"
)

type referenceObject struct {
	data        []byte
	metadata    map[string]string
	contentType string
}
type referenceUpload struct {
	key    string
	object referenceObject
	parts  map[int32][]byte
}

// Models the actual provider failure: completion unconditionally replaces its
// destination. Only conditional PutObject atomically rejects another writer.
type referenceProvider struct {
	mu                            sync.Mutex
	objects                       map[string]referenceObject
	uploads                       map[string]*referenceUpload
	sequence, aborts, completions int
	failPart, loseCompletion      bool
	publicationError              error
	commitOnError                 bool
	cancelOnPublish               context.CancelFunc
	headErrorKey                  string
}

func referenceError(code string) error { return &smithy.GenericAPIError{Code: code} }
func (p *referenceProvider) PutObject(_ context.Context, in *s3.PutObjectInput, _ ...func(*s3.Options)) (*s3.PutObjectOutput, error) {
	data, err := io.ReadAll(in.Body)
	if err != nil {
		return nil, err
	}
	p.mu.Lock()
	defer p.mu.Unlock()
	key := aws.ToString(in.Key)
	if aws.ToString(in.IfNoneMatch) != "*" {
		return nil, errors.New("missing atomic create condition")
	}
	if _, exists := p.objects[key]; exists {
		return nil, referenceError("PreconditionFailed")
	}
	if p.publicationError != nil && !p.commitOnError {
		return nil, p.publicationError
	}
	p.objects[key] = referenceObject{data: data, metadata: in.Metadata, contentType: aws.ToString(in.ContentType)}
	if p.cancelOnPublish != nil {
		p.cancelOnPublish()
		return nil, context.Canceled
	}
	return &s3.PutObjectOutput{}, p.publicationError
}
func (p *referenceProvider) HeadObject(_ context.Context, in *s3.HeadObjectInput, _ ...func(*s3.Options)) (*s3.HeadObjectOutput, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if aws.ToString(in.Key) == p.headErrorKey {
		return nil, referenceError("AccessDenied")
	}
	object, ok := p.objects[aws.ToString(in.Key)]
	if !ok {
		return nil, referenceError("NotFound")
	}
	return &s3.HeadObjectOutput{ContentLength: aws.Int64(int64(len(object.data))), ContentType: aws.String(object.contentType), Metadata: object.metadata}, nil
}
func (p *referenceProvider) DeleteObject(_ context.Context, in *s3.DeleteObjectInput, _ ...func(*s3.Options)) (*s3.DeleteObjectOutput, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	delete(p.objects, aws.ToString(in.Key))
	return &s3.DeleteObjectOutput{}, nil
}
func (p *referenceProvider) DeleteObjects(_ context.Context, in *s3.DeleteObjectsInput, _ ...func(*s3.Options)) (*s3.DeleteObjectsOutput, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	for _, key := range in.Delete.Objects {
		delete(p.objects, aws.ToString(key.Key))
	}
	return &s3.DeleteObjectsOutput{}, nil
}
func (p *referenceProvider) ListObjectsV2(_ context.Context, in *s3.ListObjectsV2Input, _ ...func(*s3.Options)) (*s3.ListObjectsV2Output, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	keys := []string{}
	for key := range p.objects {
		if strings.HasPrefix(key, aws.ToString(in.Prefix)) && key > aws.ToString(in.ContinuationToken) {
			keys = append(keys, key)
		}
	}
	sort.Strings(keys)
	out := &s3.ListObjectsV2Output{}
	if len(keys) > 2 {
		keys = keys[:2]
		out.IsTruncated = aws.Bool(true)
		out.NextContinuationToken = aws.String(keys[1])
	}
	for _, key := range keys {
		out.Contents = append(out.Contents, types.Object{Key: aws.String(key)})
	}
	return out, nil
}
func (p *referenceProvider) CreateMultipartUpload(_ context.Context, in *s3.CreateMultipartUploadInput, _ ...func(*s3.Options)) (*s3.CreateMultipartUploadOutput, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.sequence++
	id := fmt.Sprint(p.sequence)
	p.uploads[id] = &referenceUpload{key: aws.ToString(in.Key), object: referenceObject{metadata: in.Metadata, contentType: aws.ToString(in.ContentType)}, parts: map[int32][]byte{}}
	return &s3.CreateMultipartUploadOutput{UploadId: aws.String(id)}, nil
}
func (p *referenceProvider) UploadPart(_ context.Context, in *s3.UploadPartInput, _ ...func(*s3.Options)) (*s3.UploadPartOutput, error) {
	data, err := io.ReadAll(in.Body)
	if err != nil {
		return nil, err
	}
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.failPart && aws.ToInt32(in.PartNumber) == 2 {
		return nil, errors.New("interrupted part")
	}
	p.uploads[aws.ToString(in.UploadId)].parts[aws.ToInt32(in.PartNumber)] = data
	return &s3.UploadPartOutput{ETag: aws.String(fmt.Sprint(aws.ToInt32(in.PartNumber)))}, nil
}
func (p *referenceProvider) CompleteMultipartUpload(_ context.Context, in *s3.CompleteMultipartUploadInput, _ ...func(*s3.Options)) (*s3.CompleteMultipartUploadOutput, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.completions++
	id := aws.ToString(in.UploadId)
	upload, ok := p.uploads[id]
	if !ok {
		return nil, referenceError("NoSuchUpload")
	}
	for index, part := range in.MultipartUpload.Parts {
		if aws.ToInt32(part.PartNumber) != int32(index+1) {
			return nil, errors.New("unordered completion")
		}
		upload.object.data = append(upload.object.data, upload.parts[int32(index+1)]...)
	}
	// Deliberately ignore IfNoneMatch. An unsafe implementation overwrites here.
	p.objects[upload.key] = upload.object
	delete(p.uploads, id)
	if p.loseCompletion {
		return nil, referenceError("NoSuchUpload")
	}
	return &s3.CompleteMultipartUploadOutput{}, nil
}
func (p *referenceProvider) AbortMultipartUpload(_ context.Context, in *s3.AbortMultipartUploadInput, _ ...func(*s3.Options)) (*s3.AbortMultipartUploadOutput, error) {
	p.mu.Lock()
	defer p.mu.Unlock()
	p.aborts++
	delete(p.uploads, aws.ToString(in.UploadId))
	return &s3.AbortMultipartUploadOutput{}, nil
}

func referenceStorage(t *testing.T) (*S3Storage, *referenceProvider) {
	t.Helper()
	provider := &referenceProvider{objects: map[string]referenceObject{}, uploads: map[string]*referenceUpload{}}
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		provider.mu.Lock()
		object, ok := provider.objects[strings.TrimPrefix(r.URL.Path, "/media/")]
		provider.mu.Unlock()
		if !ok {
			http.NotFound(w, r)
			return
		}
		w.Header().Set("Content-Type", object.contentType)
		http.ServeContent(w, r, "video.mp4", time.Time{}, bytes.NewReader(object.data))
	}))
	t.Cleanup(server.Close)
	storage, err := NewS3Storage(S3Config{AccessKey: "synthetic", SecretKey: "synthetic", Bucket: "media", Endpoint: server.URL, PathStyle: true, Region: "us-east-1"})
	if err != nil {
		t.Fatal(err)
	}
	storage.client = provider
	return storage, provider
}
func saveReferenceFixture(t *testing.T, ctx context.Context, storage *S3Storage, key, content string) error {
	t.Helper()
	filename := filepath.Join(t.TempDir(), "source")
	if err := os.WriteFile(filename, []byte(content), 0600); err != nil {
		t.Fatal(err)
	}
	file, err := os.Open(filename)
	if err != nil {
		t.Fatal(err)
	}
	defer file.Close()
	return storage.saveMultipart(ctx, file, int64(len(content)), key, "video/mp4", 6)
}
func referenceBytes(t *testing.T, storage *S3Storage, key string) string {
	t.Helper()
	url, err := storage.SignedURL(context.Background(), key, time.Minute)
	if err != nil {
		t.Fatal(err)
	}
	response, err := http.Get(url)
	if err != nil {
		t.Fatal(err)
	}
	defer response.Body.Close()
	data, err := io.ReadAll(response.Body)
	if err != nil || response.StatusCode != 200 {
		t.Fatalf("read: %d %v", response.StatusCode, err)
	}
	return string(data)
}

func TestMultipartReferencesPreventOverwriteEvenWhenCompletionIgnoresConditions(t *testing.T) {
	storage, provider := referenceStorage(t)
	key := "clips/job/source.mp4"
	start := make(chan struct{})
	results := make(chan struct {
		content string
		err     error
	}, 4)
	for _, content := range []string{"first video bytes", "second video bytes", "third video bytes", "fourth video bytes"} {
		go func(content string) {
			<-start
			results <- struct {
				content string
				err     error
			}{content, saveReferenceFixture(t, context.Background(), storage, key, content)}
		}(content)
	}
	close(start)
	winner := ""
	for range 4 {
		result := <-results
		if result.err == nil {
			if winner != "" {
				t.Fatal("multiple publications accepted")
			}
			winner = result.content
		} else if !s3PreconditionFailed(result.err) {
			t.Fatal(result.err)
		}
	}
	if winner == "" {
		t.Fatal("no publication succeeded")
	}
	if got := referenceBytes(t, storage, key); got != winner {
		t.Fatal("winner's bytes replaced")
	}
	if provider.completions != 4 || len(provider.objects) != 2 || len(provider.uploads) != 0 {
		t.Fatalf("private loser cleanup failed: completions=%d objects=%d", provider.completions, len(provider.objects))
	}
	if size, err := storage.Size(context.Background(), key); err != nil || size != int64(len(winner)) {
		t.Fatalf("size %d: %v", size, err)
	}
	if exists, err := storage.Exists(context.Background(), key); err != nil || !exists {
		t.Fatal(exists, err)
	}
}

func TestMultipartReferenceFailureRecovery(t *testing.T) {
	for _, scenario := range []string{"part-failure", "lost-completion", "lost-publication", "uncommitted-publication", "unknown-head", "cancelled-publication", "legacy-conflict"} {
		t.Run(scenario, func(t *testing.T) {
			storage, p := referenceStorage(t)
			key := "clips/job/source.mp4"
			ctx, cancel := context.WithCancel(context.Background())
			defer cancel()
			switch scenario {
			case "part-failure":
				p.failPart = true
			case "lost-completion":
				p.loseCompletion = true
			case "lost-publication":
				p.publicationError = referenceError("RequestTimeout")
				p.commitOnError = true
			case "uncommitted-publication":
				p.publicationError = referenceError("RequestTimeout")
			case "cancelled-publication":
				p.cancelOnPublish = cancel
			case "unknown-head", "legacy-conflict":
				p.objects[key] = referenceObject{data: []byte("original"), contentType: "video/mp4"}
				if scenario == "unknown-head" {
					p.headErrorKey = key
				}
			}
			err := saveReferenceFixture(t, ctx, storage, key, "replacement video bytes")
			success := scenario == "lost-completion" || scenario == "lost-publication"
			if (err == nil) != success {
				t.Fatalf("unexpected result %v", err)
			}
			if len(p.uploads) != 0 {
				t.Fatal("pending upload leaked")
			}
			switch scenario {
			case "part-failure":
				if len(p.objects) != 0 || p.aborts != 1 {
					t.Fatal("interrupted payload not cleaned")
				}
			case "lost-completion", "lost-publication", "cancelled-publication":
				if got := referenceBytes(t, storage, key); got != "replacement video bytes" {
					t.Fatal("committed media broken")
				}
			case "uncommitted-publication":
				if len(p.objects) != 1 {
					t.Fatal("ambiguous payload was discarded")
				}
				if _, ok := p.objects[key]; ok {
					t.Fatal("published failed reference")
				}
			case "unknown-head":
				if len(p.objects) != 2 {
					t.Fatal("unconfirmed payload was discarded")
				}
			case "legacy-conflict":
				if len(p.objects) != 1 || referenceBytes(t, storage, key) != "original" {
					t.Fatal("legacy object changed or losing payload leaked")
				}
			}
		})
	}
}

func TestReferenceReadsRejectTamperingAndMissingPayload(t *testing.T) {
	for _, scenario := range []string{"version", "type", "foreign-key", "identity", "length", "size", "missing", "denied", "nested"} {
		t.Run(scenario, func(t *testing.T) {
			storage, p := referenceStorage(t)
			key := "clips/job/source.mp4"
			if err := saveReferenceFixture(t, context.Background(), storage, key, "video bytes"); err != nil {
				t.Fatal(err)
			}
			object := p.objects[key]
			payloadKey, err := url.PathUnescape(object.metadata["sneepcut-ref-key"])
			if err != nil {
				t.Fatal(err)
			}
			switch scenario {
			case "version":
				object.metadata["sneepcut-ref-version"] = "2"
			case "type":
				object.contentType = "video/mp4"
			case "foreign-key":
				object.metadata["sneepcut-ref-key"] = "clips/other/private.mp4"
			case "identity":
				payload := p.objects[payloadKey]
				payload.metadata["sneepcut-write-id"] = "different-writer"
				p.objects[payloadKey] = payload
			case "length":
				object.data = append(object.data, 'x')
			case "size":
				object.metadata["sneepcut-ref-size"] = "-1"
			case "missing":
				delete(p.objects, payloadKey)
			case "denied":
				p.headErrorKey = payloadKey
			case "nested":
				payload := p.objects[payloadKey]
				payload.contentType = mediaReferenceType
				p.objects[payloadKey] = payload
			}
			p.objects[key] = object
			if _, err := storage.SignedURL(context.Background(), key, time.Minute); err == nil {
				t.Fatal("signed invalid reference")
			}
			if _, err := storage.Size(context.Background(), key); err == nil {
				t.Fatal("accepted invalid reference size")
			}
			if exists, err := storage.Exists(context.Background(), key); err == nil || exists {
				t.Fatal("broken reference treated as safely missing or present")
			}
		})
	}
}

func TestReferenceDeletionAndReservedNamespaceIsolation(t *testing.T) {
	storage, p := referenceStorage(t)
	key := "clips/job/source.mp4"
	ctx := context.Background()
	if err := saveReferenceFixture(t, ctx, storage, key, "video bytes"); err != nil {
		t.Fatal(err)
	}
	blob, err := url.PathUnescape(p.objects[key].metadata["sneepcut-ref-key"])
	if err != nil {
		t.Fatal(err)
	}
	if validKey(blob) {
		t.Fatal("internal payload accepted as public key")
	}
	if _, err := storage.SignedURL(ctx, blob, time.Minute); !errors.Is(err, ErrInvalidKey) {
		t.Fatal("internal payload signed directly")
	}
	if err := storage.Delete(ctx, blob); !errors.Is(err, ErrInvalidKey) {
		t.Fatal("internal payload deleted directly")
	}
	if err := storage.Delete(ctx, key); err != nil || len(p.objects) != 0 {
		t.Fatal("single deletion left payload", err)
	}
	if err := storage.Delete(ctx, key); err != nil {
		t.Fatal("delete not idempotent", err)
	}
	for _, key := range []string{"clips/job/a.mp4", "clips/job/b.mp4", "clips/job-neighbor/c.mp4"} {
		if err := saveReferenceFixture(t, ctx, storage, key, "video bytes"); err != nil {
			t.Fatal(err)
		}
	}
	// An ambiguous publication also leaves a private orphan under the owner prefix.
	p.publicationError = referenceError("RequestTimeout")
	if err := saveReferenceFixture(t, ctx, storage, "clips/job/orphan.mp4", "orphan bytes"); err == nil {
		t.Fatal("expected publication failure")
	}
	p.publicationError = nil
	count, err := storage.DeletePrefix(ctx, "clips/job")
	if err != nil || count != 2 {
		t.Fatal("logical deletion count", count, err)
	}
	if len(p.objects) != 2 || referenceBytes(t, storage, "clips/job-neighbor/c.mp4") != "video bytes" {
		t.Fatal("neighbor changed or orphan survived")
	}
}

func TestMultipartSignedURLNormalizesToStableLogicalKey(t *testing.T) {
	storage, _ := referenceStorage(t)
	for _, key := range []string{"clips/job/source.mp4", "clips/job/clip 映像.mp4"} {
		if err := saveReferenceFixture(t, context.Background(), storage, key, "video bytes"); err != nil {
			t.Fatal(err)
		}
		signed, err := storage.SignedURL(context.Background(), key, time.Minute)
		if err != nil {
			t.Fatal(err)
		}
		parsed, err := url.Parse(signed)
		if err != nil {
			t.Fatal(err)
		}
		base := (&url.URL{Scheme: parsed.Scheme, Host: parsed.Host, Path: "/media"}).String()
		if got, err := keyFromReference(signed, "", base, ""); err != nil || got != key {
			t.Fatalf("signed URL roundtrip: %q %v", got, err)
		}
		if _, err := keyFromReference(strings.TrimPrefix(parsed.Path, "/media/"), "", base, ""); !errors.Is(err, ErrInvalidKey) {
			t.Fatal("accepted raw internal path")
		}
		foreign := *parsed
		foreign.Host = "foreign.invalid"
		if _, err := keyFromReference(foreign.String(), "", base, ""); !errors.Is(err, ErrInvalidKey) {
			t.Fatal("normalized foreign origin")
		}
		if _, err := keyFromReference(strings.Replace(signed, ".sneepcut-multipart/", ".sneepcut-multipart%2F", 1), "", base, ""); !errors.Is(err, ErrInvalidKey) {
			t.Fatal("normalized escaped separator")
		}
		if referenceBytes(t, storage, key) != "video bytes" {
			t.Fatal("Unicode read changed")
		}
	}
}

type multipartMigrationStorage struct{ *S3Storage }

func (s multipartMigrationStorage) Save(ctx context.Context, filename, key, contentType string) error {
	file, err := os.Open(filename)
	if err != nil {
		return err
	}
	defer file.Close()
	info, err := file.Stat()
	if err != nil {
		return err
	}
	return s.saveMultipart(ctx, file, info.Size(), key, contentType, 6)
}

func TestMigrationVerifiesAndRetriesMultipartReferences(t *testing.T) {
	storage, _ := referenceStorage(t)
	source, err := NewLocalStorage(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer source.Close()
	key := "clips/job/source.mp4"
	original := filepath.Join(t.TempDir(), "source.mp4")
	if err = os.WriteFile(original, []byte("original video bytes"), 0600); err != nil {
		t.Fatal(err)
	}
	if err = source.Save(context.Background(), original, key, "video/mp4"); err != nil {
		t.Fatal(err)
	}
	first, err := MigrateLocal(context.Background(), source, multipartMigrationStorage{storage})
	if err != nil || first.Copied != 1 {
		t.Fatal(first, err)
	}
	retry, err := MigrateLocal(context.Background(), source, multipartMigrationStorage{storage})
	if err != nil || retry.Existing != 1 || retry.Copied != 0 {
		t.Fatal(retry, err)
	}
	if referenceBytes(t, storage, key) != "original video bytes" {
		t.Fatal("migration changed payload")
	}
	localPath, err := source.Path(key)
	if err != nil {
		t.Fatal(err)
	}
	if err = os.WriteFile(localPath, []byte("changed video bytes"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err = MigrateLocal(context.Background(), source, multipartMigrationStorage{storage}); err == nil {
		t.Fatal("accepted changed migration source")
	}
	if referenceBytes(t, storage, key) != "original video bytes" {
		t.Fatal("migration replaced retained payload")
	}
}
