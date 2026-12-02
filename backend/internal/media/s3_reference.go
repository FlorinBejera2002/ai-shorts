package media

import (
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/url"
	"path"
	"strconv"
	"strings"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/aws/smithy-go"
)

const multipartNamespace = ".sneepcut-multipart"
const mediaReferenceType = "application/vnd.sneepcut.media-reference+json"

var errInvalidMediaReference = errors.New("invalid or incomplete stored media reference")

type mediaReference struct {
	Version int    `json:"version"`
	Key     string `json:"key"`
	Size    int64  `json:"size"`
	WriteID string `json:"writeId"`
}

func internalMediaKey(key string) bool {
	for _, part := range strings.Split(key, "/") {
		if part == multipartNamespace {
			return true
		}
	}
	return false
}

func multipartObjectKey(key, writeID string) string {
	return path.Join(path.Dir(key), multipartNamespace, writeID, path.Base(key))
}

// Storage-signed URLs can be normalized back to their stable logical key.
// Plain application references to internal payload paths remain invalid.
func logicalMultipartKey(key string) (string, bool) {
	parts := strings.Split(key, "/")
	for index, part := range parts {
		if part != multipartNamespace {
			continue
		}
		if index+3 != len(parts) {
			return "", false
		}
		id, err := hex.DecodeString(parts[index+1])
		if err != nil || len(id) != 32 || hex.EncodeToString(id) != parts[index+1] {
			return "", false
		}
		logical := strings.Join(append(parts[:index:index], parts[index+2]), "/")
		return logical, validKey(logical) && multipartObjectKey(logical, parts[index+1]) == key
	}
	return "", false
}

func newMediaReference(key string, size int64) mediaReference {
	var random [32]byte
	_, _ = rand.Read(random[:])
	id := hex.EncodeToString(random[:])
	return mediaReference{Version: 1, Key: multipartObjectKey(key, id), Size: size, WriteID: id}
}

func (r mediaReference) body() []byte {
	// This fixed structure contains only strings and integers; marshaling cannot fail.
	data, _ := json.Marshal(r)
	return data
}

func (r mediaReference) metadata() map[string]string {
	return map[string]string{
		"sneepcut-ref-version": "1", "sneepcut-ref-key": url.PathEscape(r.Key),
		"sneepcut-ref-size": strconv.FormatInt(r.Size, 10), "sneepcut-write-id": r.WriteID,
	}
}

func referenceFromHead(key string, head *s3.HeadObjectOutput) (*mediaReference, error) {
	if head == nil {
		return nil, errInvalidMediaReference
	}
	marked := aws.ToString(head.ContentType) == mediaReferenceType
	for name := range head.Metadata {
		marked = marked || strings.HasPrefix(name, "sneepcut-ref-")
	}
	if !marked {
		return nil, nil // Existing direct objects keep their original representation.
	}
	r := mediaReference{Version: 1, WriteID: head.Metadata["sneepcut-write-id"]}
	var err error
	r.Key, err = url.PathUnescape(head.Metadata["sneepcut-ref-key"])
	if err != nil || url.PathEscape(r.Key) != head.Metadata["sneepcut-ref-key"] {
		return nil, errInvalidMediaReference
	}
	r.Size, err = strconv.ParseInt(head.Metadata["sneepcut-ref-size"], 10, 64)
	id, idErr := hex.DecodeString(r.WriteID)
	if err != nil || idErr != nil || len(id) != 32 || hex.EncodeToString(id) != r.WriteID || r.Size < 0 ||
		head.Metadata["sneepcut-ref-version"] != "1" || aws.ToString(head.ContentType) != mediaReferenceType ||
		r.Key != multipartObjectKey(key, r.WriteID) || !validObjectKey(r.Key) ||
		head.ContentLength == nil || *head.ContentLength != int64(len(r.body())) {
		return nil, errInvalidMediaReference
	}
	return &r, nil
}

// Read the logical object first; only references created by this format may
// resolve an internal payload, bound to this exact logical key and writer.
func (s *S3Storage) resolveHead(ctx context.Context, key string, head *s3.HeadObjectOutput) (string, *s3.HeadObjectOutput, error) {
	r, err := referenceFromHead(key, head)
	if err != nil || r == nil {
		return key, head, err
	}
	payload, err := s.client.HeadObject(ctx, &s3.HeadObjectInput{Bucket: aws.String(s.bucket), Key: aws.String(r.Key)})
	if err != nil {
		return "", nil, fmt.Errorf("read referenced media payload: %w", err)
	}
	if payload == nil || payload.Metadata["sneepcut-write-id"] != r.WriteID || payload.ContentLength == nil || *payload.ContentLength != r.Size {
		return "", nil, errInvalidMediaReference
	}
	if nested, err := referenceFromHead(r.Key, payload); err != nil || nested != nil {
		return "", nil, errInvalidMediaReference
	}
	return r.Key, payload, nil
}

func s3Missing(err error) bool {
	var api smithy.APIError
	return errors.As(err, &api) && (api.ErrorCode() == "NotFound" || api.ErrorCode() == "NoSuchKey")
}

func s3PreconditionFailed(err error) bool {
	var api smithy.APIError
	return errors.As(err, &api) && api.ErrorCode() == "PreconditionFailed"
}

func (s *S3Storage) removeUnpublishedPayload(ctx context.Context, key string) {
	cleanup, cancel := context.WithTimeout(context.WithoutCancel(ctx), 30*time.Second)
	defer cancel()
	// A cleanup failure leaves only our private orphan. Prefix deletion can retry
	// it; cleanup must never delete or alter another writer's published object.
	_, _ = s.client.DeleteObject(cleanup, &s3.DeleteObjectInput{Bucket: aws.String(s.bucket), Key: aws.String(key)})
}

func (s *S3Storage) publishReference(ctx context.Context, key string, r mediaReference) error {
	body := r.body()
	_, err := s.client.PutObject(ctx, &s3.PutObjectInput{
		Bucket: aws.String(s.bucket), Key: aws.String(key), Body: strings.NewReader(string(body)),
		ContentLength: aws.Int64(int64(len(body))), ContentType: aws.String(mediaReferenceType),
		IfNoneMatch: aws.String("*"), Metadata: r.metadata(),
	})
	if err == nil {
		return nil
	}
	if ctx.Err() == nil && uncertainS3Write(err) {
		head, checkErr := s.client.HeadObject(ctx, &s3.HeadObjectInput{Bucket: aws.String(s.bucket), Key: aws.String(key)})
		if checkErr == nil && head != nil {
			saved, refErr := referenceFromHead(key, head)
			if refErr == nil && saved != nil && *saved == r {
				return nil
			}
			if s3PreconditionFailed(err) && refErr == nil && head.ContentLength != nil &&
				head.Metadata["sneepcut-write-id"] != r.WriteID {
				// The conditional operation lost and HEAD proves this is not our
				// publication. Only our unique losing payload may be removed.
				s.removeUnpublishedPayload(ctx, r.Key)
			}
		}
	}
	// If HEAD is unavailable/missing or the result is otherwise ambiguous, retain
	// the payload: a delayed successful publication must never become dangling.
	return err
}
