package media

import (
	"context"
	"errors"
	"io"
	"os"
	"sync"

	"github.com/aws/aws-sdk-go-v2/aws"
	"github.com/aws/aws-sdk-go-v2/service/s3"
	"github.com/aws/aws-sdk-go-v2/service/s3/types"
)

const multipartConcurrency = 8

// Bound parallelism without buffering parts in memory. Each SDK attempt reads a
// seekable file section; completion receives parts in numeric order even when
// requests finish out of order. All requests finish/cancel before abort cleanup.
func (s *S3Storage) uploadParts(parent context.Context, client s3MultipartAPI, file *os.File, size int64, key string, uploadID *string, partSize int64) ([]types.CompletedPart, error) {
	if size <= 0 || partSize <= 0 || (size-1)/partSize >= 10000 {
		return nil, errors.New("invalid multipart upload size")
	}
	count := int((size-1)/partSize + 1)
	parts := make([]types.CompletedPart, count)
	ctx, cancel := context.WithCancel(parent)
	defer cancel()
	jobs := make(chan int)
	failures := make(chan error, 1)
	var workers sync.WaitGroup
	for range min(multipartConcurrency, count) {
		workers.Add(1)
		go func() {
			defer workers.Done()
			for index := range jobs {
				offset := int64(index) * partSize
				length := min(partSize, size-offset)
				part, err := client.UploadPart(ctx, &s3.UploadPartInput{
					Bucket: aws.String(s.bucket), Key: aws.String(key), UploadId: uploadID,
					PartNumber: aws.Int32(int32(index + 1)), ContentLength: aws.Int64(length),
					Body: io.NewSectionReader(file, offset, length),
				})
				if err == nil && (part == nil || aws.ToString(part.ETag) == "") {
					err = errors.New("storage returned no multipart part ETag")
				}
				if err != nil {
					select {
					case failures <- err:
					default:
					}
					cancel()
					return
				}
				parts[index] = types.CompletedPart{PartNumber: aws.Int32(int32(index + 1)), ETag: part.ETag}
			}
		}()
	}
send:
	for index := range count {
		select {
		case jobs <- index:
		case <-ctx.Done():
			break send
		}
	}
	close(jobs)
	workers.Wait()
	select {
	case err := <-failures:
		return nil, err
	default:
		return parts, ctx.Err()
	}
}
