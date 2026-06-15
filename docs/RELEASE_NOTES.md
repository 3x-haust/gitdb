# GitDB Runtime Rebuild Release Notes

## Pull Request Draft

Title:

```text
feat: rebuild GitDB as a first-party database runtime
```

Summary:

- Removes the old adapter positioning and documents GitDB as a runtime for using
  a GitHub repository as application database storage.
- Adds store contract v2, manifest-gated batch commits, local writer locks,
  GitHub tree-commit sync, page snapshots, equality indexes, compaction, and a
  first-party table API with bulk write methods.
- Publishes benchmark evidence, a rebuilt website, npm dry-run scripts, and a
  trusted publishing workflow that keeps live npm publish credential-gated.

Reviewer focus:

- Storage commit boundary: manifest sequence remains the source of truth.
- Recovery: stale snapshots and indexes are ignored or rebuilt from committed
  logs.
- Positioning: GitHub is the database repository; latency and rate limits are
  explicit tradeoffs.
- Release safety: live npm publish requires the `npm-publish` environment and
  npm trusted publisher setup.

## Architecture

GitDB is now framed as "GitHub repository as database + GitDB client runtime"
instead of a wire-protocol shell over files. The runtime owns:

- serialized transactions and manifest-gated visibility;
- local atomic writes, stale lock recovery, and store capability metadata;
- replayable mutation logs and checkpointed visible snapshots;
- rebuildable primary and secondary equality indexes;
- local plaintext compaction with checkpoint-first ordering;
- GitHub Git Database tree, commit, and non-force ref updates;
- typed `GitDb` and table APIs for app code.

The public contract is documented in `docs/ENGINE_CONTRACT.md`,
`docs/ARCHITECTURE.md`, `docs/API.md`, and `docs/MIGRATION.md`.

## Performance

Benchmark evidence was refreshed on 2026-06-15 KST with
`GITDB_BENCH_ROWS=250 corepack pnpm benchmark:compare`.

| Scenario | Writes/s | Query ms | Reopen ms |
| --- | ---: | ---: | ---: |
| local plaintext transaction batch | 173.77 | 5.48 | 66.35 |
| local encrypted transaction batch | 115.03 | 0.73 | 41.65 |
| `upsert()` single transactions | 20.32 | 0.31 | 107.08 |
| `insertMany()` bulk transaction | 238.23 | 0.13 | 55.53 |
| indexed equality lookup | 271.70 | 0.08 | 45.93 |
| local plaintext compaction | 2370.68 | 0.67 | 24.41 |

Compared with the previous same-row baseline:

- indexed table lookup improved from 46.49 writes/s to 271.70 writes/s
  (`+484.44%`, 5.84x);
- `insertMany()` is 11.73x faster than per-row `upsert()`;
- `upsertMany()` is 5.11x faster than per-row `upsert()`;
- local plaintext write throughput is roughly flat in this run, but query
  latency improved sharply;
- encrypted write throughput is slower while encrypted compaction remains a
  future storage-engine task.

Full data lives in `docs/BENCHMARKS.md`, `site/benchmark.json`, and
`site/benchmark.md`.

## Migration

Existing users should migrate toward the first-party runtime surface:

- use `GitDb.open`, `openGitDb`, `defineTable`, and table handles from the root
  package export;
- prefer `insertMany()` or `upsertMany()` for logical batches;
- declare equality indexes in table metadata when using frequent exact-match
  lookups;
- treat visible snapshots, page files, and index files as derived data;
- use `docs/MIGRATION.md` for manifest v1 to store contract v2 behavior.

Old external adapter positioning is intentionally not part of this release.

## Known limits

- GitDB remains experimental and is not a mature distributed OLTP database.
- Local writes are single-writer with stale lock recovery.
- GitHub writes are repository commits, so GitHub latency and rate limits apply.
- SQL support is intentionally bounded to the current runtime subset.
- Encrypted compaction is not enabled until encrypted checkpoint restore lands.
- Live GitHub benchmarks, npm publish, GitHub releases, and Pages release
  validation are credential-gated.

## Verification

Local verification commands for this rebuild:

```bash
corepack pnpm check
corepack pnpm test
corepack pnpm build
corepack pnpm example
GITDB_BENCH_ROWS=250 corepack pnpm benchmark:gate
GITDB_BENCH_ROWS=1000 corepack pnpm benchmark:gate
GITDB_BENCH_ROWS=250 corepack pnpm benchmark:compare
corepack pnpm pack:dry-run
corepack pnpm publish:dry-run
```

Website QA evidence:

- `evidence/rebuild/task-22-site.txt`
- `evidence/rebuild/task-22-site.png`
- `evidence/rebuild/task-22-site-mobile.png`

## Live Handoff Checklist

GitHub push and PR:

- Push branch `codex/gitdb-runtime-benchmark-site`.
- Open a draft PR with the Pull Request Draft section above.
- Attach benchmark summary from `docs/BENCHMARKS.md`.
- Confirm CI, Pages, and release workflow dry-run jobs are green.

npm publish:

- Configure npm trusted publisher for `3x-haust/gitdb`, workflow
  `release.yml`, environment `npm-publish`, allowed action `npm publish`.
- Protect the GitHub environment `npm-publish` with required reviewers.
- Create and push a `v*` tag.
- Run the release workflow from that tag, or let the tag-gated workflow start.
- Confirm `npm publish --access public` runs without `NPM_TOKEN`.

Pages deployment:

- Merge to `main` only after PR checks pass.
- Confirm `.github/workflows/pages.yml` deploys `site`.
- Open `https://3x-haust.github.io/gitdb/` and verify the guarantee matrix,
  benchmark table, API links, and npm install link.

Post-release smoke:

```bash
npm view @3xhaust/gitdb version
npm view @3xhaust/gitdb dist.tarball
npm pack @3xhaust/gitdb --dry-run
```

Then install the published package in a temporary project and run a minimal
`LocalPlaintextStore` repository insert/query smoke test.
