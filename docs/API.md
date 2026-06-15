# GitDB API

This page documents the public runtime surface exported by `@3xhaust/gitdb`.

## Install

```bash
npm install @3xhaust/gitdb
```

GitDB is ESM-only and publishes types from `dist/src/index.d.ts`.

## GitDB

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
```

`syncSchema: true` creates missing tables from table metadata. It does not run
destructive migrations.

## Table Handles

```ts
const people = db.table(Person)

await people.insert({ id: "p1", name: "Lin", team_id: "storage" })
await people.insertMany([
  { id: "p2", name: "Ada", team_id: "runtime" },
  { id: "p3", name: "Grace", team_id: "storage" },
])

await people.upsertMany([{ id: "p2", name: "Ada Lovelace", team_id: "runtime" }])

const storagePeople = await people.select({ team_id: "storage" })
const ada = await people.first({ id: "p2" })
const deleted = await people.deleteWhere({ id: "p1" })
```

`insertMany()` and `upsertMany()` share one transaction boundary. Prefer them
over repeated single-row calls when loading batches.

## Indexes

Indexes are equality-only and rebuildable. The table metadata records intent:

```ts
indexes: [{ columns: ["team_id"], name: "people_team_id_idx" }]
```

The runtime maintains primary/equality indexes from committed rows. Simple
table `select({ ... })` calls and safe `SELECT * FROM table WHERE col = literal`
queries use the index path. Stale or missing index snapshot files are ignored
because indexes are derived data.

## Engine

```ts
import { GitDbEngine, LocalPlaintextStore } from "@3xhaust/gitdb"

const engine = await GitDbEngine.open({
  snapshotPolicy: { mode: "interval", mutations: 100 },
  store: new LocalPlaintextStore({ root: ".gitdb" }),
})

await engine.execute("CREATE TABLE people (id STRING, name STRING)")
await engine.execute("INSERT INTO people VALUES ('p1', 'Lin')")
const rows = await engine.execute("SELECT * FROM people WHERE id = 'p1'")
```

Transactions run on an isolated database copy and persist only after the
callback succeeds:

```ts
await engine.transaction(async (tx) => {
  await tx.execute("INSERT INTO people VALUES ('p2', 'Ada')")
  await tx.execute("INSERT INTO people VALUES ('p3', 'Grace')")
})
```

## Compaction

```ts
const result = await engine.compact()
```

Compaction is currently enabled for local plaintext stores. It writes a matching
page snapshot, advances the manifest to an empty `logSegments` list, then
deletes obsolete mutation segments. Reopen still trusts the manifest sequence,
not index files.

## Stores

Local plaintext:

```ts
new LocalPlaintextStore({ root: ".gitdb" })
```

Local encrypted:

```ts
import { LocalEncryptedStore, createAesGcmCipher } from "@3xhaust/gitdb"

new LocalEncryptedStore({
  cipher: createAesGcmCipher(process.env.GITDB_KEY ?? ""),
  root: ".gitdb",
})
```

GitHub plaintext:

```ts
import { GitHubPlaintextStore } from "@3xhaust/gitdb"

new GitHubPlaintextStore({
  branch: "main",
  owner: "3x-haust",
  prefix: "gitdb/v1",
  repo: "my-project-db",
  token: process.env.GITDB_GITHUB_TOKEN ?? "",
})
```

GitHub stores batch writes with the Git Database tree, commit, and non-force ref
update flow. GitHub is durable remote storage and audit history; SELECT queries
still run locally.

## Migration

Existing `gitdb/v1` repositories remain readable. The next committed write
upgrades manifest metadata to v2, while the path layout remains `gitdb/v1`.
Unreferenced mutation files are ignored unless the manifest lists them. See
[MIGRATION.md](MIGRATION.md) for rollback and storage details.
