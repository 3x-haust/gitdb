# GitDB

[English](../README.md) | 한국어 | [Website](https://3x-haust.github.io/gitdb/)

GitDB는 GitHub 저장소를 backend로 쓰는 서버리스 RDB식 데이터베이스입니다.
데이터는 해당 저장소 안에 커밋된 파일로 남습니다: manifest, replay 가능한
mutation log, 선택적인 plaintext snapshot입니다. 별도 DB 서버를 띄우지 않습니다.

Extension, static app, demo, agent, 작은 tool처럼 backend infra를 두기 어려운
곳에서 table, query, transaction 같은 관계형 DB 동작을 쓰기 위해 만들었습니다.

```text
serverless app
  -> GitDB table, SQL, transaction, index operation
  -> GitHub repository가 database
  -> Git commit이 durable history
```

GitDB는 서버리스 코드에 작은 RDB 형태를 제공합니다: schema, row, indexed
select, join, delete, transaction, plaintext/encrypted storage, Git history.
GitHub latency와 rate limit은 트레이드오프입니다. 목표는 hot OLTP가 아니라
저빈도 앱 데이터입니다.

## 왜 GitDB인가

다음 상황에 적합합니다:

- 프로젝트나 앱마다 별도 GitHub DB repository를 두고 싶을 때
- extension, static app, demo, agent, tool에 별도 backend DB 서버를 두기 싫을 때
- GitHub 저장소 위에서 table, SQL, transaction, index 같은 RDB식 API가 필요할 때
- plaintext mode로 repository 파일을 바로 검토하고 싶을 때
- encrypted mode로 manifest와 mutation log를 GitHub에 opaque하게 저장하고 싶을 때
- durable history를 Git history 자체로 남기고 싶을 때

높은 처리량의 OLTP, 짧은 latency의 multi-writer workload, 큰 analytics, secret
management, client-side GitHub token으로 접근되면 안 되는 데이터에는 쓰면 안 됩니다.

## 현재 표면

| 영역 | 현재 동작 |
| --- | --- |
| Serverless package export | `@3xhaust/gitdb/browser`의 fetch 기반 GitHub store와 Web Crypto |
| Node entrypoint | `@3xhaust/gitdb`의 CLI, local store, Octokit 기반 GitHub store |
| App API | `GitDb.open`, `openGitDb`, `defineTable`, typed table handle |
| Table API | `insert`, `insertMany`, `upsert`, `upsertMany`, `select`, `first`, `deleteWhere` |
| SQL engine | `CREATE TABLE`, `INSERT`, `DELETE`, `SELECT`, join, grouping, ordering, aggregate |
| GitHub storage | non-force Git ref update를 쓰는 plaintext/encrypted manifest/log store |
| Local storage | Node 개발과 CLI용 plaintext/encrypted store |
| Durability | manifest-gated mutation log replay |
| Concurrency | 열린 database당 single writer, GitHub branch conflict retry |
| CLI | `gitdb keygen`, `gitdb query`, `gitdb check` |

## 서버리스 빠른 시작

설치:

```bash
npm install @3xhaust/gitdb
```

서버가 없는 앱에서는 browser-safe package export를 씁니다:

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

서버리스 encrypted mode:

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

Extension에서는 GitHub API host permission과 repository contents 권한이 있는
사용자 token 또는 OAuth flow가 필요합니다. 배포되는 extension 코드에 넓은 권한의
personal token을 하드코딩하면 안 됩니다.

## 저장소 구조

Plaintext mode는 검토 가능한 JSON을 씁니다:

```text
gitdb/v1/
  manifest.json
  log/
    00000000000000000001.json
    00000000000000000002.json
```

Node plaintext store는 page snapshot도 쓸 수 있습니다:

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

Encrypted mode는 opaque 파일을 씁니다:

```text
gitdb/v1/
  manifest.enc
  log/
    00000000000000000001.enc
```

Manifest가 committed boundary입니다. Manifest에 적힌 log segment만 replay되므로
orphan 파일이 있어도 DB state가 되지 않습니다.

## Node와 CLI

Root package export에는 Node-only local store와 CLI helper가 포함됩니다:

```ts
import { GitDb, LocalPlaintextStore } from "@3xhaust/gitdb"

const db = await GitDb.open({
  store: new LocalPlaintextStore({ root: ".gitdb" }),
})
```

Encryption key 생성:

```bash
gitdb keygen
```

Store 확인:

```bash
GITDB_ENCRYPTION=off GITDB_ROOT=.gitdb gitdb check
```

SQL 한 문장 실행:

```bash
GITDB_ENCRYPTION=off GITDB_ROOT=.gitdb \
  gitdb query "CREATE TABLE todos (id STRING, title STRING)"
```

GitHub-backed store는 예제와 같은 환경 변수를 씁니다:

```env
GITDB_GITHUB_OWNER=3x-haust
GITDB_GITHUB_REPO=my-project-db
GITDB_GITHUB_BRANCH=main
GITDB_GITHUB_PREFIX=gitdb/v1
GITDB_GITHUB_TOKEN=github_token_with_contents_write_access
```

## 예제

레포에는 실제 GitHub DB repository에 쓰는 예제를 두 개만 둡니다. 둘 다
browser-compatible GitHub store adapter를 설정한 뒤 GitDB table API만 사용합니다.
그래서 extension/static app과 같은 구조를 보여줍니다:

- `examples/api-plaintext`
- `examples/api-encrypted`

실행:

```bash
corepack pnpm example
```

먼저 `GITDB_GITHUB_OWNER`, `GITDB_GITHUB_TOKEN`, `GITDB_KEY`를 설정하세요.
`GITDB_GITHUB_REPO`를 생략하면 `gitdb-example-db`를 사용합니다. 예제는 repo가
없으면 만들고, 실제 Git commit을 남긴 뒤 GitHub에서 다시 읽어 검증합니다.

## 벤치마크

```bash
corepack pnpm benchmark
GITDB_BENCH_ROWS=250 corepack pnpm benchmark:compare
GITDB_BENCH_ROWS=250 GITDB_BENCH_GITHUB_ROWS=25 corepack pnpm benchmark:compare:github
```

Benchmark는 local store와 실제 GitHub store에서 insert, filtered select, join,
filtered delete가 얼마나 걸리는지 보여줍니다. GitHub profile은 plaintext와
encrypted 데이터를 실제 repository에 쓰므로 API 왕복과 Git commit 시간이 포함됩니다.

## 문서

- [API](API.md)
- [Architecture](ARCHITECTURE.md)
- [Benchmarks](BENCHMARKS.md)
- [Migration](MIGRATION.md)
- [Release Handoff](RELEASE.md)
- [Release Notes](RELEASE_NOTES.md)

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
