# GitDB Migration Guide

This guide covers the public npm API and durable storage format supported by
GitDB 0.1.x while the runtime is being rebuilt around an explicit storage engine
contract.

## Public API

The root package export is the stable consumer surface. Treat anything outside
this list as internal unless a future release documents it here.

- `createGitDbDataSource`
- `defineEntity`
- `GitDbDataSource`
- `GitDbRepository`
- `GitDbEntityIndexDefinition`
- `GitDbInsertResult`
- `GitDbSaveManyResult`
- `GitDbEngine`
- `GitDbDurabilityMode`
- `GitDbEngineOptions`
- `LocalPlaintextStore`
- `LocalEncryptedStore`
- `GitHubEncryptedStore`
- `GitDbStore`
- `GitDbStoreV2`
- `GitDbCommitBatch`
- `GitDbStoreCapabilities`
- `SnapshotPolicy`
- `commitBatchThroughStore`

GitDB is ESM-only. The npm root export provides `import` and `types`; it does
not provide a CommonJS `require` condition.

## Storage Format

The current on-disk and GitHub path layout remains `gitdb/v1/`.

Plaintext stores use:

```text
gitdb/v1/
  manifest.json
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

## Store Contract V2

`store contract v2` is additive. Existing v1 stores that implement
`readManifest`, `writeManifest`, `appendMutation`, and `readMutations` can be
used through `commitBatchThroughStore`. The compatibility path appends mutation
segments first, then advances the manifest boundary.

New stores should expose `GitDbStoreCapabilities` conservatively. A capability
flag must remain `false` until that store actually owns the guarantee. For
example, local atomic writes, locks, compaction, and GitHub tree commits are not
claimed by the v2 compatibility adapter.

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
