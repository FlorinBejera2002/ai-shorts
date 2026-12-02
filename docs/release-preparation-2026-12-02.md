# Release preparation — 2 December 2026

Execution boundary: build and rehearsal only. Do not deploy or activate S3.

**Follow-up:** the [multipart fix](hetzner-multipart-fix-2026-12-02.md) is committed in candidate `71a6db0e9971a61045ea94aa36f107668e7b772b`, rebuilt and staged. The [full migration rehearsal](hetzner-migration-rehearsal-2026-12-02.md) passed, including every media file, all 310 Studio entries, cold recovery, real synthetic generation/edit/render and unchanged retained-bucket verification. The initial candidate observations and blocker below are historical; Helsinki provider recovery and the final writer-frozen cutover remain outstanding. No deployment or production storage switch occurred.

## Application candidate

The reviewed candidate is `8d1949c2df8f19c82ca119ab36e75a61dd0e11a3` on `main`, runtime tree `07d7c7b11608ab0072348daa6451544704373b4c`. All seven application images were built on the production server and staged under `/opt/sneepcut.incoming`; no service was activated. The live release remains `5077cbe8eb382355` with local storage.

Recovery assets are under `/opt/sneepcut-backups/release-prep-20261202-8d1949c2`, outside release rotation. The available running image set has recovery tags, stopped holder containers and an exported image archive. Old exited jobs whose images had already disappeared are recorded separately. Candidate images also have distinct `sneepcut-candidate:<service>-8d1949c2` tags and stopped holders; record and use their manifest rather than relying on mutable `latest` tags.

The fresh database dump restored successfully into a network-isolated `sneepcut_integration_test` database. All 52 public-table row counts matched, at revision `20261126_spanish_locale`. File archives passed complete SHA-256 readback against the live files before and after capture:

| Volume | Files | Bytes |
| --- | ---: | ---: |
| Media | 2,486 | 15,829,705,561 |
| Studio | 3,834 | 18,874,639,433 |
| Caddy configuration | 3 | 8,935 |
| Caddy data/certificates | 24 | 35,307 |

This was an online recovery capture. A fresh, writer-frozen cross-service snapshot is still required at the actual storage cutover. It must not be described as already taken.

The independent encrypted recovery copy on the operator's Windows computer is complete. Full authenticated decryption and SHA-256 verification matched all 28 original recovery files, totaling 36,863,737,363 bytes. The encrypted archive is 35,325,682,680 bytes, with SHA-256 `c2bf858b0c5365acc7184dfc07111aee2a32cb6d4a9986c8efb54130f92ecad0`. Evidence is in `artifacts/release-prep-20261202/encrypted-backup.json`.

Its destination is outside the Git checkout, under `../ai-shorts-runtime/backups/release-prep-20261202-8d1949c2`. Keep `recovery.tar.zst.aesgcm`, `recovery-key.dpapi`, the verification report and the supplied restore helpers together. The recovery secret uses Windows DPAPI for the operator's account; restoring under another account requires a separately exported recovery secret. Temporary plaintext repair files and redundant interrupted archives were removed after verification. This completes the independent-copy gate for the online capture; the fresh writer-frozen cutover snapshot remains required.

## Completed candidate checks

- All application images built, including the complete Go race/vet build checks.
- Effective Compose configuration passed with local defaults and a separate, inactive private S3 profile. AWS keys reach only storage services. The future Studio prefix remains a final-snapshot placeholder; this profile was not applied.
- Caddy configuration validation included the current private `/config` import.
- Nine deployment/storage/helper regressions passed on the server in disposable fixtures, including the stdin-isolation negative control.
- Fifty-three Studio tests passed inside the exact candidate image, covering session renewal, account/origin isolation, clip imports and composition behavior.
- A synthetic upload passed real ClamAV scanning; the isolated candidate generated two clips using the configured hosted AI provider. Both clips opened as distinct Studio projects, and same-account HTTP session renewal retained its cookie identity.
- The production-built frontend and Studio passed a same-site HTTPS browser fixture: real login, generated-project handoff, video playback, saving an edit, reopening it and sibling-project isolation. Secure-cookie renewal preserved identity and in-flight access while rejecting an untrusted origin. No reconnect banner appeared with the correct fixture origins. Initial HTTP/proxy artifacts were corrected in the harness, not in application source.
- The exact candidate migrator also accepted a network-isolated restore of the fresh production dump at revision `20261126_spanish_locale`.
- A fresh disposable Docker volume initialized the worker's `/app/processing-tmp` as UID 10001, mode 0700, writable by the runtime user and outside served media. Available disk space exceeded the 40 GB per maximum-size concurrent job requirement.
- No production database, account, job, media or running application container is used as a mutation fixture.

The read-only admin dependency audit reports zero vulnerabilities with production dependencies selected. The full build-tool tree still reports advisories in `source-map-js` and Vite; these packages run during builds/development, while the shipped admin image serves static files through Nginx. No dependency or lockfile change was made. The warning classification does not claim a complete application security audit. See the [source-map consumer advisory](https://github.com/advisories/GHSA-68fv-2mgg-jv7q) and [Vite middleware advisory](https://github.com/advisories/GHSA-9jrq-w75r-8gcw); detailed audit results are retained with the preparation evidence.

## Hetzner qualification: storage cutover blocked

The multipart no-overwrite check **fails** on the accepted Helsinki bucket. This is a compatibility blocker, independently of the open provider latency incident.

The exact candidate adapter saved a 134,217,851-byte synthetic object, then attempted to save different bytes to the same owned test key. Both `CompleteMultipartUpload` requests carried `If-None-Match: *`. Hetzner returned HTTP 200 for both, and complete downloaded SHA-256 verification proved that the second request replaced the first object's bytes. The focused rerun recorded zero SDK retries, so this was not uncertain-response reconciliation. The original hash was `340e773bfa90bc4a3c8224eac5ae041f57508efe301b0fffed856209963ccb6e`; the replacement hash was `c58039718df911bac267c74c5cff760b07452155cf5ee31881559af74ad8002e`.

Do not waive the condition or replace it with an existence check. A provider-supported atomic publication method or a reviewed storage-adapter change must pass the same conflict test before any S3 activation. The opt-in regression is `TestHetznerS3MultipartCompatibility`; `node scripts/test-hetzner-s3-server.mjs sc --multipart-conflict-only` selects the narrow reproduction using the existing explicit stdin credential/bucket confirmation contract. The tests contain no credentials.

A subsequent fix investigation also ruled out conditional server-side copying: Hetzner returned 200 twice despite the destination condition and replaced the owned synthetic object's bytes. That probe was fully cleaned. A fresh run of the existing concurrent conditional-PUT regression passed. The operator then approved the [multipart publication design](hetzner-multipart-publication-design-2026-12-02.md); the follow-up report above records its completed implementation and qualification.

Other qualification results:

| Check | Result |
| --- | --- |
| Three 11.15 MB synthetic video transfers, full hashes and ranges | Passed; uploads 6.43–6.93 seconds, downloads 0.39–0.49 seconds |
| TikTok owned-origin handler delivery from private S3, HEAD/ranges | Passed; no post sent |
| Small-object conditional create and migration compatibility | Passed |
| 1,003-object pagination and prefix cleanup with neighbor preservation | Passed |
| Interrupted multipart upload abort and pending-upload cleanup | Passed |
| Injected lost successful completion, reconciled by own write ID | Passed |
| Candidate Studio private import, real thumbnail/render, cache-loss recovery | Passed |
| Two-client Studio soak: 20 saves, 20 cold opens, competing saves | Passed using normal application recovery budgets |
| Retained production backfill after all probes | All 5,290 objects unchanged in key, size and ETag; zero extra/missing objects |

All probe objects and multipart uploads were confined to owned synthetic prefixes and cleaned. No original backfill object was changed. Do not clean `sneepcut-test`.

The 128 MiB qualification does not certify maximum-size 10 GB transfers or the final migration duration. Those measurements belong to the full rehearsal after the atomic-publication blocker is resolved.

The full cloud data-migration rehearsal was withheld after this safety gate failed. It is not a pass and remains required after a compatible publication method is verified. Hetzner still reports [Helsinki write degradation](https://status.hetzner.com/incident/dc7b91f2-74e9-4931-82f7-ddc5e405534e) as in progress. A bounded successful Studio soak does not establish provider recovery.

## Media delta and final migration boundary

Compared with the retained 26 November backfill, the fresh media snapshot has 565 new keys totaling 3,360,747,244 bytes, zero changed existing keys and two old keys absent locally. Preserve those two remote objects; this is not a deletion sync. Recompute the delta under the final writer freeze.

The earlier `studio/v1` prefix remains a retained snapshot. Rehearse a complete import of the final Studio tree into a fresh cutover prefix after compatibility is resolved, verify every saved namespace and cold recovery, and only then measure the maintenance window. Keep production API, worker and Studio on local storage until the separately authorized coordinated cutover.

Final read-only production verification at 11:45 UTC confirmed release `5077cbe8eb382355`, unchanged running container identities and start times, healthy application endpoints and local storage in the API, worker and Studio. Unauthenticated Studio listing returned 401 and unsigned media returned 403. Local `main` and fetched `origin/main` both remain at the candidate commit. The qualification tests and runbook updates are uncommitted; application runtime source is unchanged.

Non-secret reports are retained under `artifacts/release-prep-20261202/`. Private environments, raw production backups and image archives remain outside Git. No release activation, production storage switch, push or bucket-settings change has been performed.
