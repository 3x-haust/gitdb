# GitDB Migration Guide

This guide covers the public npm API and durable storage format supported by
GitDB 0.1.x while the runtime is being rebuilt around an explicit storage engine
contract.

## Public API

The root package export is the Node consumer surface. The browser subpath is the
stable serverless/extension surface. Treat anything outside these lists as
internal unless a future release documents it here.

- `GitDb`
- `openGitDb`
- `defineTable`
- `GitDbTable`
- `GitDbTableIndexDefinition`
- `GitDbInsertResult`
- `GitDbUpsertResult`
- `GitDbEngine`
- `GitDbDurabilityMode`
- `GitDbEngineOptions`
- `LocalPlaintextStore`
- `LocalEncryptedStore`
- `GitHubPlaintextStore`
- `GitHubEncryptedStore`
- `GitDbStore`
- `GitDbStoreV2`
- `GitDbCommitBatch`
- `GitDbStoreCapabilities`
- `GitDbCompactionResult`
- `SnapshotPolicy`
- `commitBatchThroughStore`

GitDB is ESM-only. The npm root export provides `import` and `types`; it does
not provide a CommonJS `require` condition.

The `@3xhaust/gitdb/browser` export includes the shared runtime API plus:

- `GitHubFetchPlaintextStore`
- `GitHubFetchEncryptedStore`
- `createWebAesGcmCipher`
- `WebAesGcmCipher`
- `GitHubFetch`
- `GitHubFetchStoreOptions`
- `GitHubFetchTreeCommitInput`
- `GitHubFetchTreeCommitResult`
- `GitHubFetchTreeEntry`

The browser export intentionally excludes local filesystem stores, Node crypto,
CLI helpers, and Octokit-backed classes.

## Storage Format

The current on-disk and GitHub path layout remains `gitdb/v1/`.

Plaintext stores use:

```text
gitdb/v1/
  manifest.json
  snapshot.json
  people/
    schema.json
    pages.json
    pages/
      000000.json
    indexes.json
  log/
    00000000000000000001.json
```

Encrypted stores use:

```text
gitdb/v1/
  manifest.enc
  log/
    00000000000000000001.enc
```

`manifest v1` remains readable. Its committed boundary is the manifest sequence
and `logSegments` list. Visible snapshots are still an optimization and are used
only when their checkpoint sequence matches the manifest.

Page snapshots replace old whole-table `data.json` snapshots. New plaintext
checkpoints write `pages/*.json`, `pages.json`, `indexes.json`, and
`snapshot.json`.

## Store Contract V2

`store contract v2` is additive. Existing v1 stores that implement
`readManifest`, `writeManifest`, `appendMutation`, and `readMutations` can be
used through `commitBatchThroughStore`. The compatibility path appends mutation
segments first, then advances the manifest boundary.

New stores should expose `GitDbStoreCapabilities` conservatively. A capability
flag must remain `false` until that store actually owns the guarantee. For
example, local atomic writes, locks, compaction, and GitHub tree commits are not
claimed by the v2 compatibility adapter.

Current local plaintext capabilities include atomic writes, locks, visible
snapshots, and compaction. Local encrypted stores keep compaction disabled until
encrypted checkpoint restore is implemented. GitHub stores claim tree commits
because they use Git tree, commit, and non-force ref update operations.

## Durability Modes

`GitDbDurabilityMode` accepts `local`, `sync`, and `background`. `sync` is the
default and preserves the current behavior: the configured store commits before
the transaction returns. `local` is for local-durable transaction paths.
`background` reserves the local-commit-plus-remote-sync shape; until the remote
queue task lands, it must not be treated as remote durability.

## Upgrade Behavior

Opening an existing `gitdb/v1/` repository does not rewrite files. GitDB reads
the current manifest and replays listed mutation segments. The path layout stays
`gitdb/v1/`; after the next successful committed write, the manifest itself is
advanced to v2 metadata so future recovery can distinguish upgraded stores.

Equality indexes are rebuildable. If `indexes.json` is missing, stale, or
manually edited, GitDB rebuilds runtime indexes from committed rows instead of
trusting the file.

If a v2 batch is committed through a v1 store, rollback behavior is the same as
the previous manifest-gated model: unreferenced mutation segments may exist, but
they are not replayed unless the manifest references them. A stale
compare-and-swap guard rejects the commit before new mutations are appended.

## Rollback

Before testing an upgrade, create a filesystem backup of the store directory:

```sh
cp -R gitdb "gitdb.backup.$(date +%Y%m%d%H%M%S)"
```

To rollback a failed upgrade attempt, keep or restore the last known-good
manifest file and remove any unreferenced log files only after confirming they
are not listed in `logSegments`. Do not edit encrypted payloads by hand; restore
the previous encrypted manifest and segment files as a set.

## Compaction Migration

`GitDbEngine.compact()` is additive. It does not change the path prefix and does
not delete logs until after a matching page snapshot and advanced manifest are
durable. After successful local plaintext compaction, `manifest.json` has an
empty `logSegments` list and old segment files have been removed.

Rollback from a compaction crash:

- If `manifest.json` still lists old segments, keep those segment files.
- If `manifest.json` has an empty `logSegments` list, keep `snapshot.json` and
  the matching page files.
- If both manifest and snapshot are damaged, restore the last filesystem or Git
  backup as a set.
