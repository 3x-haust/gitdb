# GitDB

English | [한국어](docs/README.ko.md) | [Website](https://3x-haust.github.io/gitdb/)

GitDB is a first-party database runtime that uses repository storage as durable
history. Queries execute locally. Writes commit through a manifest-gated
mutation log. Plaintext stores expose reviewable page snapshots, while GitHub
stores sync durable state through Git tree commits.

```text
App code
  -> GitDB database + table handles
  -> Local SQL engine + equality indexes
  -> Manifest, mutation log, page snapshots, compaction
  -> GitHub repository for durable history and audit
```

GitDB is not a single JSON file with a SQL-shaped API. Its identity is the
runtime and storage engine: transaction boundaries, single-writer control,
replayable logs, checkpointed snapshots, rebuildable indexes, compaction, and
GitHub audit sync.

## Why GitDB

Use GitDB when you want:

- A database repository per project, for example `my-app-db`
- Local query execution without per-query network round trips
- GitDB-native SQL and table APIs without a third-party adapter layer
- Human-inspectable plaintext snapshots for public demos and reviewable data
- Encrypted manifest and mutation logs for private local data
- Auditable Git commits for agents, demos, content tools, config tools, and
  low-frequency app data

GitDB is still experimental. Do not use it for high-throughput OLTP, low-latency
distributed writers, range-heavy analytics, or workloads that require mature
multi-node coordination.

## Current Surface

| Area | Current behavior |
| --- | --- |
| App API | `GitDb.open`, `openGitDb`, `defineTable`, typed table handles |
| Table API | `insert`, `insertMany`, `upsert`, `upsertMany`, `select`, `first`, `deleteWhere` |
| SQL engine | `CREATE TABLE`, `INSERT`, `DELETE`, `SELECT`, joins, grouping, ordering, aggregates |
| Indexes | Rebuildable primary/equality indexes for simple equality lookup |
| Storage | Local plaintext, local encrypted, GitHub plaintext, GitHub encrypted |
| Durability | Manifest-gated mutation log replay with checkpointed visible snapshots |
| Concurrency | Local single-writer with multiple readers and stale lock recovery |
| Compaction | Local plaintext log compaction behind page snapshot checkpoints |
| GitHub sync | Git Database tree, commit, and non-force ref updates |
| CLI | `gitdb keygen`, `gitdb query`, `gitdb check` |
| Package | npm exports, bin, pack dry-run, publish dry-run scripts |

## Guarantee Matrix

| Capability | Guarantee | Boundary |
| --- | --- | --- |
| Transactions | Mutations are serialized and manifest-gated before becoming committed state. | In-process queue plus store commit boundary |
| Concurrency | Local stores own a single writer lock with stale recovery; readers can reopen committed state. | Not distributed OLTP |
| Durability | Reopen uses a checkpoint only when its sequence matches the manifest; otherwise logs replay. | Manifest sequence |
| Snapshots | Plaintext snapshots are page-level JSON files plus `snapshot.json`. | Optimization, not source of truth |
| Indexes | Equality indexes rebuild from committed rows and are ignored when stale or missing. | Derived data |
| Compaction | Checkpoint first, manifest advance second, obsolete log deletion last. | Local plaintext store |
| GitHub remote | Writes use tree commit batches and non-force ref updates. | Remote audit sync, not SELECT hot path |

## Repository Layout

Plaintext mode writes internal state plus human-readable snapshots:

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

`schema.json` contains only schema:

```json
{
  "name": "people",
  "columns": ["id", "name", "team_id"]
}
```

Page files contain rows:

```json
[
  { "id": "p1", "name": "Lin", "team_id": "t1" },
  { "id": "p2", "name": "Ada", "team_id": "t2" }
]
```

Encrypted mode writes opaque files:

```text
gitdb/v1/
  manifest.enc
  log/
    00000000000000000001.enc
```

## Quick Start

Install:

```bash
npm install @3xhaust/gitdb
```

Use the first-party table API:

```ts
import { defineTable, GitDb, LocalPlaintextStore } from "@3xhaust/gitdb"
import { z } from "zod"

const PersonRow = z.object({
  id: z.string(),
  name: z.string(),
  team_id: z.string(),
})

const Person = defineTable({
  columns: { id: "STRING", name: "STRING", team_id: "STRING" },
  indexes: [{ columns: ["team_id"], name: "people_team_id_idx" }],
  name: "people",
  primaryKey: "id",
  row: PersonRow,
})

const db = await GitDb.open({
  store: new LocalPlaintextStore({ root: ".gitdb" }),
  syncSchema: true,
  tables: [Person],
})

const people = db.table(Person)
await people.insertMany([
  { id: "p1", name: "Lin", team_id: "storage" },
  { id: "p2", name: "Ada", team_id: "runtime" },
])
await people.upsertMany([{ id: "p2", name: "Ada Lovelace", team_id: "runtime" }])

const storagePeople = await people.select({ team_id: "storage" })
const joined = await db.query(
  "SELECT people.name FROM people WHERE people.team_id = 'storage'",
)
```

Secondary indexes are equality-only metadata on `defineTable`. The runtime uses
rebuilt equality indexes for simple `select({ ... })` and `SELECT * ... WHERE`
lookups when the query shape is safe; other SQL falls back to the local SQL
engine.

## CLI

Generate an encryption key:

```bash
gitdb keygen
```

Check the configured store:

```bash
GITDB_ENCRYPTION=off GITDB_ROOT=.gitdb gitdb check
```

Execute one SQL statement:

```bash
GITDB_ENCRYPTION=off GITDB_ROOT=.gitdb \
  gitdb query "CREATE TABLE people (id STRING, name STRING)"
```

## Environment Model

Local plaintext mode:

```env
GITDB_ENCRYPTION=off
GITDB_ROOT=.gitdb
```

Local encrypted mode:

```env
GITDB_ENCRYPTION=on
GITDB_KEY=generated-by-gitdb-keygen
GITDB_ROOT=.gitdb
```

GitHub-backed modes additionally use:

```env
GITDB_GITHUB_OWNER=3x-haust
GITDB_GITHUB_REPO=my-project-db
GITDB_GITHUB_BRANCH=main
GITDB_GITHUB_PREFIX=gitdb/v1
GITDB_GITHUB_TOKEN=github_token_with_contents_write_access
```

Leave `GITDB_GITHUB_TOKEN` blank for local-only development. Use
`GITDB_ENCRYPTION=off` only for intentional public demos where table names,
columns, and rows should be visible.

## Operations

Run the bundled example:

```bash
corepack pnpm example
```

This builds the package and runs the plaintext and encrypted GitHub-backed API
examples against a separate database repository. Set `GITDB_GITHUB_OWNER`,
`GITDB_GITHUB_TOKEN`, and `GITDB_KEY` first; `GITDB_GITHUB_REPO` defaults to
`gitdb-example-db` and GitDB creates that repo when it is missing:

- `examples/api-plaintext`
- `examples/api-encrypted`

Run local benchmarks:

```bash
corepack pnpm benchmark
```

Compare current benchmark evidence with the previous documented run:

```bash
GITDB_BENCH_ROWS=250 corepack pnpm benchmark:compare
```

Compact committed logs on a local plaintext engine:

```ts
const engine = await GitDbEngine.open({ store: new LocalPlaintextStore({ root: ".gitdb" }) })
await engine.compact()
```

Compaction writes a matching page snapshot first, advances the manifest to an
empty log list second, and deletes obsolete log segments last.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [API](docs/API.md)
- [Benchmarks](docs/BENCHMARKS.md)
- [Migration](docs/MIGRATION.md)
- [Release Handoff](docs/RELEASE.md)
- [Release Notes](docs/RELEASE_NOTES.md)

## Current Limitations

- SQL support is intentionally limited to the subset GitDB currently executes.
- Local writes are single-writer with stale lock recovery. This is not
  distributed OLTP.
- GitHub tree commits are for durable audit sync, not the SELECT hot path.
- Local encrypted compaction is not enabled until encrypted checkpoint restore
  lands.
- Public plaintext mode is not private mode.

## Commands

```bash
corepack pnpm check
corepack pnpm test
corepack pnpm build
corepack pnpm benchmark
corepack pnpm benchmark:evaluate
corepack pnpm pack:dry-run
corepack pnpm publish:dry-run
corepack pnpm example
```

## License

MIT
