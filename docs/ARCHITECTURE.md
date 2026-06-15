# GitDB Architecture

GitDB is a first-party database runtime over repository storage. Applications
use GitDB's own API; query execution stays local; repository storage provides
durable history and audit.

## Runtime Layers

1. **First-party API**
   - `createGitDbDataSource`
   - `defineEntity`
   - `GitDbRepository`
   - `insert`, `insertMany`, `saveMany`, `find`, `findOne`, `delete`

2. **SQL engine**
   - Local SQL execution with joins, grouping, ordering, and aggregates
   - Serialized mutation queue
   - Isolated transaction copies
   - Rebuildable equality indexes

3. **Storage engine contract**
   - Manifest read/write
   - Mutation append/replay
   - Additive batch commit boundary
   - Optional lock, snapshot, compaction, and GitHub tree-commit capabilities

4. **Repository storage**
   - Local plaintext for public, inspectable page snapshots
   - Local encrypted for opaque manifest and log files
   - GitHub plaintext/encrypted for remote durable history

## Guarantee Matrix

| Area | What GitDB guarantees | What it does not claim |
| --- | --- | --- |
| Transactions | Successful mutations advance one manifest sequence boundary. Failed mutations restore the previous committed state. | Cross-process distributed transactions |
| Concurrency | Local stores use a single-writer lock with timeout and stale recovery. Readers reopen committed state. | Multi-host OLTP write coordination |
| Durability | Manifest-listed mutation logs replay on open. Matching visible snapshots can replace replay. | Trusting uncheckpointed snapshot files |
| Snapshots | Plaintext snapshots are page-level JSON files with `snapshot.json` as the checkpoint. | Treating snapshots as the source of truth |
| Indexes | Equality indexes rebuild from committed rows and accelerate safe equality lookups. | Full SQL optimizer or range indexes |
| Compaction | Local plaintext compaction writes checkpoint first, manifest second, deletes old logs last. | Encrypted checkpoint compaction |
| GitHub sync | Remote writes use tree creation, commit creation, and non-force ref update. | SELECT over GitHub or live remote lock service |

## Commit Boundary

The manifest is the committed boundary. A mutation becomes durable only when the
manifest references its segment. Unreferenced segments may exist after a crash,
but they are not replayed.

For batch commits, GitDB writes mutation segments first and advances the
manifest last. Stores with native batch support can commit the manifest and log
files together. GitHub stores use the Git Database API to write a tree, create a
commit, and update the branch ref with `force: false`.

## Recovery

On open:

1. Read the manifest.
2. Read a visible snapshot only if the store supports it.
3. Use the snapshot only when its checkpoint sequence equals the manifest
   sequence.
4. Otherwise replay manifest-listed mutation segments in order.
5. Rebuild equality indexes from the recovered rows.

This is why stale page files, stale `indexes.json`, and orphan mutation files do
not corrupt query results.

## Snapshots And Indexes

Plaintext snapshots are designed for review and faster reopen:

```text
gitdb/v1/
  snapshot.json
  people/
    schema.json
    pages.json
    pages/
      000000.json
    indexes.json
```

`indexes.json` is derived data. It is useful for inspection and future tooling,
but the runtime does not trust it over committed rows.

## Compaction

`GitDbEngine.compact()` currently targets local plaintext stores:

1. Write a visible page snapshot at the current manifest sequence.
2. Advance the manifest to an empty `logSegments` list.
3. Delete obsolete mutation segment files.

Crash behavior:

- Before checkpoint: old manifest and old logs remain usable.
- After checkpoint before manifest: old manifest can still reopen safely.
- After manifest before deletion: new manifest reopens from the checkpoint while
  old logs are harmless.

## Concurrency Tier

GitDB's supported local tier is single-writer, multiple-reader. The local lock
prevents two local writers from committing at the same time. GitHub remote
updates use optimistic non-force ref updates and retry on conflict. This is
bounded concurrency control, not distributed OLTP.

## GitHub Remote Path

GitHub is remote durable storage and audit history:

```text
read ref -> read base commit -> create tree -> create commit -> update ref
```

The branch update is non-force by default. A conflict triggers a fresh read and
retry. Query execution still happens in the local runtime; GitHub is not the
SELECT hot path.
