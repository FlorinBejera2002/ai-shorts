# Hetzner migration rehearsal — 2 December 2026

Status: complete and verified. Candidate `71a6db0e9971a61045ea94aa36f107668e7b772b` is committed on local `main` and built. No Git push, application deployment or production storage switch occurred. The official Helsinki write-latency incident is still open; successful rehearsal does not clear that live-storage gate.

## Candidate and recovery inputs

All seven application images and the standalone media importer were built from the committed source archive and staged under `/opt/sneepcut.incoming`. Each image has its own immutable image-ID record, candidate tag and stopped holder container. The previous recovery image sets remain retained. The source archive was removed locally and on the server after building.

The build passed `go test -race ./...` and `go vet ./...`. The exact new Studio image passed 55 affected regressions and server type checking. The new migrator accepted a network-isolated production-dump restore at `20261126_spanish_locale`: all 52 table counts and 1,590 rows matched. All 57 restored clips had their primary media file in the restored manifest. The inactive future S3 profile and local-default Compose configuration passed; AWS credentials stay confined to storage services.

The verified recovery capture was restored into a disposable server directory. Every restored file matched its original SHA-256 manifest, and a second complete hash scan after migration proved the restored sources unchanged.

| Restored tree | Files | Bytes |
| --- | ---: | ---: |
| Media | 2,486 | 15,829,705,561 |
| Studio | 3,834 | 18,874,639,433 |

The independent encrypted recovery copy remains on the operator's computer outside Git, as recorded in the [preparation report](release-preparation-2026-12-02.md). This is an **online recovery capture**, not a final writer-frozen cross-service snapshot. Live writers were not paused for this rehearsal.

## Complete import and recovery

The existing private `sneepcut-test` bucket and accepted Helsinki credentials were used. All restored snapshot imports went under the fresh, marked prefix `rehearsals/20261202-71a6db0e9971a610-51c0dadb8e09`; retained production backfill and `studio/v1` objects were excluded from writes. Synthetic generation used separate, newly created owner/job media prefixes, which were also cleaned.

The exact candidate media CLI ran over eight disjoint, balanced restored-source partitions. Each partition preserved every original logical key below the rehearsal-only media prefix. Read-only mounts and full destination downloads verified all **2,486 files / 15,829,705,561 bytes**. A complete repeat accepted **2,486 existing files**, copied zero new files, and again verified every byte. Reference-backed large objects and ordinary objects used the production adapter.

Four disjoint Studio partitions used the candidate's actual `migrateStudioState` importer, with original project roots mounted read-only and separate writable cache roots. All **310 entries** imported and downloaded with verification: 50 editable projects, 57 snapshots, 57 baselines, 4 generated entries, 4 staged entries, 57 receipts, 8 deleted-artifact entries, 5 deleted-scope entries, 35 imports and 33 workspace heads. No deleted-owner fences or legacy special entries were present in this capture; those absent cases are not claimed as exercised by this dataset.

A new process and empty cache recovered all 310 entries, checking the complete expected path set and every persisted file's SHA-256: **3,671 files / 18,873,976,846 bytes**. The difference from the raw tree is 163 excluded regenerable/cache files. Remote head digests were unchanged before and after recovery. One existing editable project also cold-opened and produced a real sandboxed Chromium JPEG thumbnail without changing its remote head.

## Application flow and measurements

A separate synthetic account, fresh `sneepcut_integration_test` database, Redis and isolated candidate services exercised real Hetzner storage. An 11,152,898-byte video passed real ClamAV scanning; hosted AI transcription/planning and the updated worker generated two clips. Both opened as distinct Studio projects, and HTTP session renewal retained its identity. Real sandboxed thumbnails, editing/saving, empty-cache reopening, sibling isolation, FFmpeg MP4 rendering and complete rendered-file hash recovery passed. Publishing, billing and mail side effects were disabled. This run verified API and actual rendering behavior; it was not a new interactive browser playback test.

The normal-budget two-client soak passed 20 saves, 20 reopens and a competing-save test with exactly one winner. Application retry and recovery budgets were unchanged.

| Measurement | Result |
| --- | --- |
| Complete media + Studio import, concurrent | 26.79 minutes |
| Full Studio import/readback, four partitions | 9.90 minutes |
| All-entry Studio cold recovery | 13.17 minutes |
| Media retry/readback per partition | 1.72–3.06 minutes; starts were staggered |
| Studio soak including deliberate pauses | 5.12 minutes |
| Cold-recovery instrumented fetches | 6151; zero transport failures; header p95 138.5 ms, maximum 7.182 s |
| Soak instrumented fetches | 374; zero transport failures; header p95 135.5 ms, maximum 6.508 s |

Missing-object checks returned expected 404 responses; the losing conditional save returned 412. Studio metrics count intercepted fetch calls and time to response headers, not every native SDK listing or complete body-transfer duration. The standalone Go migration CLI's internal SDK/read retries were not instrumented; a successful import is not a claim of zero retries. The separate [multipart qualification](hetzner-multipart-fix-2026-12-02.md) retains the fully traced provider suite and 10,000,000,000-byte roundtrip; those unchanged-code tests were not repeated unnecessarily here.

Cold recovery, the soak, synthetic generation and staggered retry checks overlapped the full import. These figures are not a single serial maintenance-window duration. Each CLI is internally serial; the eight-partition copy timing does not describe the unpartitioned command in the older runbook. Any parallel final import must recreate verified disjoint partitions from the final frozen staging copy, cover the complete source manifest exactly once and retain each original key. Include capture, validation, activation, synthetic generation and contingency when agreeing the window. Do not promise downtime from the byte count.

## Preservation and remaining cutover gates

After all rehearsal writers stopped, cleanup removed only the marked rehearsal prefix and the exact new synthetic owner/job media prefixes. All **5,290 retained objects** still match their pre-rehearsal key, size and ETag, with zero missing/changed/extra objects and zero pending multipart uploads. The isolated databases, containers, network and restored scratch tree were removed. Original backups, local production volumes, the earlier Studio snapshot and protected image sets remain retained.

Final read-only production checks on 2 December at 16:01 Europe/Bucharest (14:01 UTC) confirmed live release `5077cbe8eb382355`, unchanged container/image identities, start times and environment, healthy public readiness/auth endpoints, and local storage without AWS credentials in API, worker and Studio. Unauthenticated Studio listing returned 401; unsigned media returned 403. Eight new candidate images remain protected and staged.

Before a later authorized S3 cutover:

1. Recheck source, production state and [Hetzner's Helsinki incident](https://status.hetzner.com/incident/dc7b91f2-74e9-4931-82f7-ddc5e405534e). It still says **In progress**, with possible slow, failed or timed-out writes. The observed multi-second tails reinforce the need to repeat normal-budget checks after provider recovery.
2. Freeze every writer and capture/verify a fresh, coherent database/media/Studio backup. The current manifest comparison has 565 new media keys / 3,360,747,244 bytes, zero changed existing keys and two old remote-only keys; recompute it under the freeze and preserve those old remote objects. Stop on any newly changed-key conflict.
3. Use a fresh final Studio prefix, import every saved namespace and verify full recovery. Preserve the existing backfill; do not clean the bucket. Apply the private future profile only during separately authorized activation of the format-compatible API, worker and Studio.
4. Keep compatible recovery readers: older binaries cannot read the new multipart-reference format. Once new S3 writes are accepted, returning to local storage requires a verified reverse migration; old local volumes are no longer a current rollback copy.

Non-secret evidence and harnesses are retained under `artifacts/migration-rehearsal-20261202/`. Private server evidence is outside release rotation under `/opt/sneepcut-backups/rehearsal-20261202-71a6db0e9971a610`. No new secrets were required. See the [deployment runbook](production-deployment-plan-2026-11-26.md) for the later authorized operations.
