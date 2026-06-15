# GitDB

[English](../README.md) | 한국어 | [Website](https://3x-haust.github.io/gitdb/)

GitDB는 프로젝트 데이터를 위한 GitHub 기반 데이터베이스 런타임입니다. 쿼리와
쓰기의 hot path는 로컬 엔진에서 처리하고, GitHub 저장소는 durable storage와
audit trail로 사용합니다.

```text
Application code
  -> GitDB database + table handles
  -> Local SQL engine + transaction queue
  -> Manifest, mutation log, visible snapshots
  -> GitHub repository for durable history
```

GitDB는 데이터베이스 파일 하나를 GitHub에 올리는 구조가 아닙니다. 핵심은
storage engine, transaction boundary, replay 가능한 mutation log, snapshot
모델, 그리고 그 위에 직접 붙는 first-party API입니다.

## 왜 GitDB인가

다음 상황에 적합합니다:

- 프로젝트마다 별도 database repository를 두고 싶을 때
- 매 쿼리마다 네트워크 왕복을 만들지 않고 로컬에서 실행하고 싶을 때
- indexed table API 계층 없이 GitDB 자체 SQL/table API로 쓰고 싶을 때
- 의도적인 public demo에서 table snapshot을 GitHub에서 바로 보고 싶을 때
- private data를 encrypted manifest와 mutation log로 저장하고 싶을 때
- agent memory, demo, content tool, config tool처럼 감사 가능한 기록이 필요한 저빈도 데이터

GitDB는 아직 실험 프로젝트입니다. 높은 처리량의 OLTP, 짧은 지연 시간의 다중
writer, range-heavy analytics, multi-node coordination이 필요한 워크로드에는
아직 적합하지 않습니다.

## 현재 표면

| 영역 | 현재 동작 |
| --- | --- |
| App API | `GitDb.open`, `openGitDb`, `defineTable`, typed table handle |
| Table API | `insert`, `insertMany`, `upsert`, `upsertMany`, `select`, `first`, `deleteWhere` |
| SQL engine | `CREATE TABLE`, `INSERT`, `DELETE`, `SELECT`, join, grouping, ordering, aggregate |
| Storage | local encrypted, local plaintext, GitHub encrypted, GitHub plaintext |
| Durability | manifest-gated mutation log replay와 visible snapshot checkpoint |
| Index | committed row에서 재빌드되는 equality index |
| Compaction | local plaintext page snapshot 뒤 log segment 삭제 |
| Concurrency | local single-writer, multiple readers, stale lock recovery, distributed OLTP 아님 |
| CLI | `gitdb keygen`, `gitdb query`, `gitdb check` |
| Example | `examples/api-plaintext`, `examples/api-encrypted` |
| Package | npm exports, bin, pack dry-run, publish dry-run 설정 |

## 저장소 구조

Plaintext mode는 내부 상태와 사람이 읽을 수 있는 snapshot을 함께 씁니다:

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

Encrypted mode는 opaque 파일을 씁니다:

```text
gitdb/v1/
  manifest.enc
  log/
    00000000000000000001.enc
```

## 빠른 시작

```bash
corepack pnpm install
corepack pnpm build
```

First-party table API:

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
await people.upsert({ id: "p1", name: "Lin", team_id: "storage" })
const storagePeople = await people.select({ team_id: "storage" })
```

Secondary index는 `defineTable`의 equality-only metadata로 선언합니다. 런타임은
committed row에서 equality index를 재빌드하고, 안전한 `select({ ... })`와 단순
`SELECT * ... WHERE` 조회에 사용합니다. `indexes.json`이 stale이어도 query
result는 committed row 기준으로 재빌드됩니다.

예제 실행:

```bash
corepack pnpm example
```

예제는 패키지를 빌드한 뒤 별도 database repo에 GitHub-backed plaintext API 예제와
암호화 API 예제를 차례로 실행합니다. `GITDB_GITHUB_OWNER`,
`GITDB_GITHUB_TOKEN`, `GITDB_KEY`를 먼저 설정해야 하며,
`GITDB_GITHUB_REPO`를 생략하면 `gitdb-example-db` repo를 사용하거나 새로
만듭니다. 각 예제는 원격 manifest 파일 존재와 GitDB read-back을 확인한 JSON
summary를 출력합니다.

## CLI

Encryption key 생성:

```bash
node dist/src/cli/main.js keygen
```

Store 확인:

```bash
GITDB_ENCRYPTION=off GITDB_ROOT=.gitdb node dist/src/cli/main.js check
```

SQL 한 문장 실행:

```bash
GITDB_ENCRYPTION=off GITDB_ROOT=.gitdb \
  node dist/src/cli/main.js query "CREATE TABLE people (id STRING, name STRING)"
```

## 환경 변수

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

GitHub 저장소를 쓸 때는 아래 값을 추가합니다:

```env
GITDB_GITHUB_OWNER=3x-haust
GITDB_GITHUB_REPO=my-project-db
GITDB_GITHUB_BRANCH=main
GITDB_GITHUB_PREFIX=gitdb/v1
GITDB_GITHUB_TOKEN=github_token_with_contents_write_access
```

로컬 개발만 할 때는 `GITDB_GITHUB_TOKEN`을 비워둡니다. `GITDB_ENCRYPTION=off`는
table 이름, column, row가 공개되어도 되는 demo에서만 사용하세요.

## 아키텍처

GitDB는 네 계층으로 나뉩니다:

1. First-party API
   - `GitDb.open`, `defineTable`, table handle, raw `query`, transaction
     access를 제공합니다.
   - 새 앱이 GitDB runtime 표면에 직접 붙도록 합니다.

2. SQL engine
   - Schema, mutation, query, join, grouping, ordering, result row를 처리합니다.
   - Local mutation을 persistence 전에 직렬화합니다.

3. Storage provider
   - Local encrypted store
   - Local plaintext store
   - GitHub encrypted/plaintext store

4. Audit and recovery model
   - Manifest가 committed sequence를 기록합니다.
   - Mutation log는 open 시 replay 가능합니다.
   - Visible snapshot은 plaintext reopen path를 빠르게 합니다.

자세한 내용은 [ARCHITECTURE.md](ARCHITECTURE.md)를 참고하세요.

## 벤치마크

Local benchmark:

```bash
corepack pnpm benchmark
```

Website benchmark evidence 갱신:

```bash
GITDB_BENCH_ROWS=250 corepack pnpm benchmark:site
```

이전 local run과 비교:

```bash
GITDB_BENCH_ROWS=250 corepack pnpm benchmark:compare
```

최근 측정:

| Scenario | Rows | Write ms | Writes/s | Join ms | Reopen ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| local plaintext throttled visible snapshots | 25 | 646.19 | 38.69 | 10.26 | 20.38 |
| local encrypted mutation log | 25 | 650.07 | 38.46 | 2.06 | 24.26 |
| table indexed equality lookup | 25 | 1012.42 | 24.69 | 1.47 | 32.68 |
| local plaintext compaction | 25 | 96.23 | 259.80 | 2.58 | 11.56 |

해석: raw local execution은 demo와 저빈도 프로젝트 데이터에 충분히 빠릅니다.
Table bulk write는 `insertMany()`나 `upsertMany()`를 쓰고, query 측정에는
equality index lookup이 포함됩니다. Compaction은 checkpoint 뒤 old log를 삭제해
reopen path를 짧게 만듭니다.

자세한 내용은 [BENCHMARKS.md](BENCHMARKS.md)를 참고하세요.

## 현재 한계

- SQL 지원 범위는 현재 실행 가능한 subset으로 제한됩니다.
- Single-row `upsert()`는 bulk path가 아닙니다. Table batch write는
  `insertMany()`나 `upsertMany()`를 사용합니다.
- Local multi-process write는 single-writer, multiple readers, stale lock
  recovery를 지원합니다. Distributed OLTP는 아닙니다.
- GitHub tree commit은 durable audit sync용이지 SELECT hot path나 distributed OLTP가 아닙니다.
- Local encrypted compaction은 encrypted checkpoint restore가 붙기 전까지 비활성화되어 있습니다.
- Public plaintext mode는 private mode가 아닙니다.

지원하지 않는 SQL은 조용히 성공한 척하지 않고 명시적으로 실패해야 합니다.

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
