# Multipart publication design

Status: approved by the operator, implemented and verified against Hetzner, including the full 10 GB transfer. See [verification and release boundaries](hetzner-multipart-fix-2026-12-02.md). No deployment, bucket setting or production storage change is authorized.

## Confirmed problem

The release qualification proved that Hetzner accepts `CompleteMultipartUpload` with `If-None-Match: *` over an existing object and replaces its bytes. The SDK sent the condition; zero SDK retries occurred in the focused reproduction.

A separate probe of conditional server-side `CopyObject` also failed: two requests sent `If-None-Match: *`, both returned HTTP 200, and readback contained the replacement bytes. All three owned synthetic objects were deleted and the probe prefix was verified empty. Evidence: `artifacts/multipart-fix-20261202/conditional-copy-probe.log`.

Hetzner documents a 5 GB limit for a single PUT and supports larger files through multipart uploads. Switching every video to a single PUT would conflict with the accepted 10 GB YouTube limit. An existence check before completion would still allow competing writers to overwrite each other.

References: [Hetzner limits](https://docs.hetzner.com/storage/object-storage/overview/), [supported actions](https://docs.hetzner.com/storage/object-storage/supported-actions/), [AWS conditional writes](https://docs.aws.amazon.com/AmazonS3/latest/userguide/conditional-writes.html). API compatibility must be established by the actual provider tests, not inferred from AWS behavior.

## Implemented format

Keep small and existing objects in their current format. For new multipart media, upload the payload under a cryptographically random internal object name. Only after the payload is complete, publish a small versioned reference at the requested logical key using conditional `PutObject` with `If-None-Match: *`. Concurrent writers can upload different private payloads, but only one reference can be created. Multipart completion never touches an existing logical object.

For logical key `clips/job/source.mp4`, the private payload key is `clips/job/.sneepcut-multipart/<64 hex random characters>/source.mp4`. The logical key holds JSON with `version`, `key`, `size` and `writeId`. Its content type is `application/vnd.sneepcut.media-reference+json`; ASCII metadata mirrors the version, URL-escaped payload key, size and write identity so HEAD can resolve it. The adapter verifies the canonical metadata, reference length, exact derived payload path, payload identity and payload size. It rejects nested references.

Part transfers use at most eight concurrent seekable 64 MiB file sections, without buffering entire parts in application memory. The existing one-hour operation budget and the 10,000,000,000-byte YouTube limit remain unchanged. Completion waits for all parts in numeric order; failures cancel and join active requests before aborting.

The Go storage adapter resolves the reference when obtaining size, checking existence, signing reads or deleting media. Application references, Studio imports, byte-range playback and the 10 GB source limit stay the same. Existing direct objects remain readable and are not rewritten. Studio's separate state-object format is outside this change.

Internal payloads should live in a reserved namespace below the owning media prefix so account/job prefix deletion can remove both references and abandoned payloads without touching neighbors. The resolver must validate the format version, logical-key binding, permitted internal path, write identity and expected size; malformed references must fail closed rather than resolve another owner's object. Public media references must not accept internal payload paths directly.

URLs under the configured storage origin normalize back to their stable logical keys, including canonical escaped spaces and Unicode filenames. Foreign origins, escaped separators, malformed internal layouts and direct relative references to internal payloads are rejected. This keeps the existing signed-URL-to-media-key roundtrip; normalization supplies no ownership authorization.

This changes raw bucket semantics: a new large video's logical object is a reference rather than the video bytes. Direct S3 tooling needs the resolver or the physical payload key. Backups must retain both objects. Every application reader and migration verifier must use the updated adapter. The staged candidate must be rebuilt and retested before this format can be written; an older application binary cannot resolve new references.

## Failure handling and cleanup

- Abort incomplete multipart uploads after known failures using an independent cleanup deadline.
- Delete only the current writer's unreferenced payload after a definite publication conflict. Never remove the winning writer's payload.
- Reconcile a lost reference-publication acknowledgement by its unique write identity. Equal bytes or mere existence do not establish ownership.
- Preserve the payload if publication is ambiguous and cannot be reconciled. A delayed successful publication must never point at a payload already deleted by error cleanup.
- Ordinary deletion and prefix cleanup must understand the reserved namespace. Crash-orphan cleanup must prove that a payload is unreferenced; an age-only lifecycle policy would also delete valid media and is unsuitable.

Single-object deletion removes the logical object before its captured payload. Prefix deletion removes private payloads/orphans within that exact owner prefix and counts only logical objects. As with the existing prefix-deletion contract, callers must coordinate active writers when deleting an owner namespace. Ambiguous publication payloads are deliberately retained for reconciliation or later owner-prefix cleanup; no autonomous age-based orphan deletion was added.

## Required verification after implementation

1. A regression endpoint that deliberately ignores conditional multipart completion and copying must still accept only one logical publication from competing writers with different bytes. Verify complete original hashes.
2. Exercise legacy direct objects, small writes, large writes, lost acknowledgements, cancellation, interrupted parts, denied/unknown HEAD results, malformed references, and cleanup isolation.
3. Run Go tests, race checks and vet. Use dedicated local fixtures for adapter/migration integration.
4. Repeat the real Hetzner multipart conflict and concurrent-publication checks under owned synthetic prefixes; verify full hashes, ranges and no leftover objects/uploads.
5. Requalify the 10 GB transfer path and run the complete cloud migration rehearsal. Preserve all retained backfill objects. These have not passed merely because a design is selected.

## Alternative

Keep the existing layout and wait for Hetzner to honor an atomic destination condition for large-object publication. This avoids a format change but leaves S3 activation blocked. No provider support message has been sent.
