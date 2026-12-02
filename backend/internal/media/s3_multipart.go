package media

import (
	"context"
	"errors"
	"os"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/aws/aws-sdk-go-v2/service/s3/types"
	"github.com/aws/smithy-go"
)

const multipartThreshold int64 = 128 << 20
const multipartPartSize int64 = 64 << 20

type s3MultipartAPI interface {
	CreateMultipartUpload(context.Context, *s3.CreateMultipartUploadInput, ...func(*s3.Options)) (*s3.CreateMultipartUploadOutput, error)
	UploadPart(context.Context, *s3.UploadPartInput, ...func(*s3.Options)) (*s3.UploadPartOutput, error)
	CompleteMultipartUpload(context.Context, *s3.CompleteMultipartUploadInput, ...func(*s3.Options)) (*s3.CompleteMultipartUploadOutput, error)
	AbortMultipartUpload(context.Context, *s3.AbortMultipartUploadInput, ...func(*s3.Options)) (*s3.AbortMultipartUploadOutput, error)
}

// Stream seekable sections instead of buffering a multi-GB video in memory.
// Only a small conditional PUT publishes the logical key. Some providers ignore
// destination conditions on multipart completion, so it only touches a unique
// private payload key, never the existing logical object.
func (s *S3Storage) saveMultipart(ctx context.Context, file *os.File, size int64, key, contentType string, partSize int64) error {
	r := newMediaReference(key, size)
	if err := s.uploadMultipart(ctx, file, size, r.Key, contentType, partSize, r.WriteID); err != nil {
		// No reference PUT has been attempted, so this payload cannot be live.
		s.removeUnpublishedPayload(ctx, r.Key)
		return err
	}
	return s.publishReference(ctx, key, r)
}

func (s *S3Storage) uploadMultipart(ctx context.Context, file *os.File, size int64, key, contentType string, partSize int64, writeID string) error {
	client, ok := s.client.(s3MultipartAPI)
	if !ok {
		return errors.New("storage does not support large media uploads")
	}
	created, err := client.CreateMultipartUpload(ctx, &s3.CreateMultipartUploadInput{Bucket: aws.String(s.bucket), Key: aws.String(key), ContentType: aws.String(contentType), Metadata: map[string]string{"sneepcut-write-id": writeID}})
	if err != nil {
		return err
	}
	if created == nil || aws.ToString(created.UploadId) == "" {
		return errors.New("storage returned no multipart upload ID")
	}
	completed := false
	defer func() {
		if completed {
			return
		}
		cleanup, cancel := context.WithTimeout(context.WithoutCancel(ctx), 30*time.Second)
		defer cancel()
		_, _ = client.AbortMultipartUpload(cleanup, &s3.AbortMultipartUploadInput{Bucket: aws.String(s.bucket), Key: aws.String(key), UploadId: created.UploadId})
	}()
	parts, err := s.uploadParts(ctx, client, file, size, key, created.UploadId, partSize)
	if err != nil {
		return err
	}
	_, err = client.CompleteMultipartUpload(ctx, &s3.CompleteMultipartUploadInput{Bucket: aws.String(s.bucket), Key: aws.String(key), UploadId: created.UploadId, IfNoneMatch: aws.String("*"), MultipartUpload: &types.CompletedMultipartUpload{Parts: parts}})
	if err == nil {
		completed = true
		return nil
	}
	// A retry after a committed completion can see NoSuchUpload. Reconcile only
	// our own write ID and size, just as for a lost conditional-create response.
	var api smithy.APIError
	missingUpload := errors.As(err, &api) && api.ErrorCode() == "NoSuchUpload"
	if ctx.Err() == nil && (uncertainS3Write(err) || missingUpload) {
		saved, e := s.client.HeadObject(ctx, &s3.HeadObjectInput{Bucket: aws.String(s.bucket), Key: aws.String(key)})
		if e == nil && saved != nil && saved.Metadata["sneepcut-write-id"] == writeID && aws.ToInt64(saved.ContentLength) == size {
			completed = true
			return nil
		}
	}
	return err
}
