# GitDB

English | [한국어](docs/README.ko.md) | [Website](https://3x-haust.github.io/gitdb/)

GitDB lets an app use a GitHub repository as its database. Data is stored as
committed files in that repository: a manifest, replayable mutation logs, and
optional plaintext snapshots. There is no database server to run.

The browser entrypoint is built for serverless clients such as extensions,
static apps, demos, agents, and small tools. It uses `fetch`, the GitHub REST
and Git Database APIs, and Web Crypto for encrypted mode.

```text
Browser extension / static app / Node tool
  -> GitDB table and SQL APIs
  -> GitHub repository as database storage
  -> Git commits as durable history
```

Queries execute in the client after GitDB opens and replays committed state.
Writes become Git commits. GitHub latency and rate limits are part of the
database tradeoff; GitDB is for low-frequency application data, not hot OLTP.

## Why GitDB

Use GitDB when you want:

- A GitHub repository per project or app, for example `my-app-db`
- No backend database server for an extension, static app, demo, agent, or tool
- A small RDB-like API over GitHub storage: tables, SQL, transactions, indexes
- Plaintext mode where repository files can be inspected and reviewed
- Encrypted mode where manifest and mutation logs are opaque in GitHub
- Durable history that is just Git history

Do not use GitDB for high-throughput OLTP, low-latency multi-writer workloads,
large analytics, secret management, or data that should not be reachable by a
client-side GitHub token.

## Current Surface

| Area | Current behavior |
| --- | --- |
| Browser entrypoint | `@3xhaust/gitdb/browser` with fetch-based GitHub stores and Web Crypto |
| Node entrypoint | `@3xhaust/gitdb` with CLI, local stores, Octokit-backed GitHub stores |
| App API | `GitDb.open`, `openGitDb`, `defineTable`, typed table handles |
| Table API | `insert`, `insertMany`, `upsert`, `upsertMany`, `select`, `first`, `deleteWhere` |
| SQL engine | `CREATE TABLE`, `INSERT`, `DELETE`, `SELECT`, joins, grouping, ordering, aggregates |
| GitHub storage | Plaintext and encrypted manifest/log stores using non-force Git ref updates |
| Local storage | Plaintext/encrypted stores for Node development and CLI use |
| Durability | Manifest-gated mutation log replay |
| Concurrency | Single writer per opened runtime; GitHub writes retry on branch conflicts |
| CLI | `gitdb keygen`, `gitdb query`, `gitdb check` |

## Browser And Extension Quick Start

Install:

```bash
npm install @3xhaust/gitdb
```

Use the browser entrypoint when the app has no server:

```ts
import { defineTable, GitDb, GitHubFetchPlaintextStore } from "@3xhaust/gitdb/browser"
import { z } from "zod"

const TodoRow = z.object({
  id: z.string(),
  title: z.string(),
  done: z.boolean(),
})

const Todo = defineTable({
  columns: { done: "BOOLEAN", id: "STRING", title: "STRING" },
  indexes: [{ columns: ["done"], name: "todos_done_idx" }],
  name: "todos",
  primaryKey: "id",
  row: TodoRow,
})

const db = await GitDb.open({
  store: new GitHubFetchPlaintextStore({
    branch: "main",
    owner: "your-github-user",
    prefix: "gitdb/v1",
    repo: "my-extension-db",
    token: userProvidedGithubToken,
  }),
  syncSchema: true,
  tables: [Todo],
})

const todos = db.table(Todo)
await todos.upsert({ done: false, id: "t1", title: "Ship extension sync" })
const openTodos = await todos.select({ done: false })
```

Encrypted browser mode:

```ts
import {
  createWebAesGcmCipher,
  GitDb,
  GitHubFetchEncryptedStore,
} from "@3xhaust/gitdb/browser"

const cipher = await createWebAesGcmCipher(base64UrlEncoded32ByteKey)
const db = await GitDb.open({
  store: new GitHubFetchEncryptedStore(
    {
      branch: "main",
      owner: "your-github-user",
      prefix: "gitdb/v1",
      repo: "my-private-db",
      token: userProvidedGithubToken,
    },
    cipher,
  ),
})
```

For extensions, include GitHub API host permissions and use a user-scoped token
or OAuth flow with repository contents access. Do not hard-code a broad personal
token into a published extension.

## Repository Layout

Plaintext mode writes reviewable JSON:

```text
gitdb/v1/
  manifest.json
  log/
    00000000000000000001.json
    00000000000000000002.json
```

Node plaintext stores can also write page snapshots:

```text
gitdb/v1/
  snapshot.json
  todos/
    schema.json
    pages.json
    pages/
      000000.json
    indexes.json
```

Encrypted mode writes opaque files:

```text
gitdb/v1/
  manifest.enc
  log/
    00000000000000000001.enc
```

The manifest is the committed boundary. Only manifest-listed log segments are
replayed, so orphan files do not become database state.

## Node And CLI

The root package export includes Node-only local stores and CLI helpers:

```ts
import { defineTable, GitDb, LocalPlaintextStore } from "@3xhaust/gitdb"

const db = await GitDb.open({
  store: new LocalPlaintextStore({ root: ".gitdb" }),
})
```

Generate an encryption key:

```bash
gitdb keygen
```

Check a configured store:

```bash
GITDB_ENCRYPTION=off GITDB_ROOT=.gitdb gitdb check
```

Execute one SQL statement:

```bash
GITDB_ENCRYPTION=off GITDB_ROOT=.gitdb \
  gitdb query "CREATE TABLE todos (id STRING, title STRING)"
```

GitHub-backed stores use the same environment shape as the examples:

```env
GITDB_GITHUB_OWNER=3x-haust
GITDB_GITHUB_REPO=my-project-db
GITDB_GITHUB_BRANCH=main
GITDB_GITHUB_PREFIX=gitdb/v1
GITDB_GITHUB_TOKEN=github_token_with_contents_write_access
```

## Examples

The repository keeps exactly two live GitHub-backed examples. Both use the
browser-compatible `fetch` store so the same shape applies to extensions and
static apps:

- `examples/api-plaintext`
- `examples/api-encrypted`

Run them against a separate database repository:

```bash
corepack pnpm example
```

Set `GITDB_GITHUB_OWNER`, `GITDB_GITHUB_TOKEN`, and `GITDB_KEY` first.
`GITDB_GITHUB_REPO` defaults to `gitdb-example-db`. The examples create the repo
when it is missing, write real Git commits, then read the data back from GitHub.

## Benchmarks

```bash
corepack pnpm benchmark
GITDB_BENCH_ROWS=250 corepack pnpm benchmark:compare
```

Benchmarks show operation timings for plaintext and encrypted stores: insert,
filtered select, join, and filtered delete on the same row count. GitHub writes
are still network-bound because they become commits, so read the local numbers
as client runtime cost before the GitHub round trip.

## Documentation

- [API](docs/API.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Benchmarks](docs/BENCHMARKS.md)
- [Migration](docs/MIGRATION.md)
- [Release Handoff](docs/RELEASE.md)
- [Release Notes](docs/RELEASE_NOTES.md)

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
