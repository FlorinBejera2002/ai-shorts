# Hetzner multipart overwrite fix

Status: committed as `71a6db0e9971a61045ea94aa36f107668e7b772b`, rebuilt and staged. The [complete migration rehearsal](hetzner-migration-rehearsal-2026-12-02.md) passed. No deployment or production storage switch has occurred.

The Go S3 adapter uploads multipart payloads under unique private names and publishes a small reference with conditional PUT. This removes its dependency on Hetzner honoring conditional multipart completion. Existing direct objects keep their format. Reads, size checks, signed URLs, migration verification and cleanup understand both formats. The approved [format and failure-handling design](hetzner-multipart-publication-design-2026-12-02.md) records the on-disk contract and rollback constraints.

The YouTube limit remains **10,000,000,000 bytes**. At most eight 64 MiB seekable sections upload concurrently; no complete parts are buffered in application memory. The existing one-hour storage operation budget is unchanged.

## Verification

- Complete Go race suite and `go vet ./...` passed in an isolated Linux test container. A final focused media race suite, including the eight-worker bound regression, also passed. Local database/Seaweed integration opt-ins were unset; those skipped tests are not claimed as integration passes. The provider tests below exercised actual Hetzner storage.
- Five storage-runner/helper tests passed.
- The final real Hetzner suite passed: 1,144 requests, zero SDK retries, zero transport errors. It covers original-byte preservation and ranges, three competing large writers with one winner, losing-payload cleanup, legacy-object preservation, interrupted upload aborts, lost completion/publication acknowledgements, small conditional creates, video delivery and 1,003-object cleanup with neighbor preservation.
- The migration regression verifies reference-backed reads, idempotent retries and preservation of a destination when the local source changes.
- Malformed references, foreign targets, incorrect identity/size, missing or denied payloads and nested references fail closed. Ambiguous publication retains its private payload rather than risk a dangling reference. Known storage URLs normalize to logical keys; direct internal references and foreign origins are rejected.
- Full **10,000,000,000-byte** upload and complete SHA-256 readback passed: upload 745.663 seconds, readback/verification 140.501 seconds. All 161 traced SDK requests returned 200, with zero retries or transport errors. The test cleaned its logical reference and payload afterward.
- A genuinely encoded 143,866,016-byte MP4 passed reference-backed Studio import with full hash verification, real sandboxed Chromium thumbnail, FFmpeg rendering and cold recovery of project/source/render. Competing Studio saves rejected the loser. Fifty-five affected Studio regressions, server type checking, and changed-file lint/format checks passed.
- Final retained-bucket inventory: all 5,290 objects match their original key, size and ETag, with zero missing/extra objects and zero pending multipart uploads after cleanup.

An initial sequential-upload test exceeded its eight-minute test-process timeout. Its partial successes are not a suite pass. Its known synthetic prefix was explicitly cleaned: seven objects and one pending multipart upload, with no retained objects affected. The final implementation uses bounded parallel parts, and the runner leaves cleanup time beyond the operation deadline. No application recovery budget was increased.

Non-secret evidence is under `artifacts/multipart-fix-20261202/`; the final suite is `full-final/`, not the preliminary `full/` report.

## Additional Studio fix found during verification

Both a padded fixture and genuinely encoded large video imported successfully but made thumbnail Chromium exit. The thumbnail request interceptor buffered an entire open-ended media response into a DevTools message. It now requests bounded 4 MiB byte ranges, preserves seek offsets and suffix reads, and cancels oversized responses if the local route fails to honor the bound. The same real large-video import/render/recovery test passed with this change. Application recovery deadlines, sandbox isolation and source size limits were unchanged. The change was tested as read-only source mounts in disposable candidate-image containers; the staged release image was not modified.

## Release boundary

These source changes are committed and included in the staged `71a6db0e9971a610` images. The [full rehearsal report](hetzner-migration-rehearsal-2026-12-02.md) records complete migration, safe retries, restored-data recovery and real cloud-flow verification with that candidate. The earlier `8d1949c2` images are retained recovery assets. Before storage activation, provider recovery and the final writer-frozen snapshot/delta remain required. Keep every retained backfill object and the earlier Studio snapshot.

All readers must support references before any new-format writer is activated. An older binary cannot read newly written reference objects; rollback after S3 activation must preserve format-compatible readers. Backups must contain references and their payloads. Ambiguous crash orphans are retained for reconciliation or later coordinated owner-prefix deletion; an age-only lifecycle policy must not delete live payloads.

Final read-only production checks confirmed the same running container/image identities and start times, healthy endpoints, release `5077cbe8eb382355`, and local storage in API, worker and Studio. No live AWS credentials or storage configuration were changed. These bounded qualification results do not replace the full migration rehearsal or establish provider-wide availability.
