export const languages = ["en", "ko"]

export const content = {
  en: {
    locale: "en-US",
    title: "GitDB - GitHub as an application database",
    description:
      "GitDB is a serverless RDB-like database that stores application data in a GitHub repository.",
    matrixBoundaryLabel: "Boundary",
    matrixGuaranteeLabel: "Guarantee",
    benchmarkMeta:
      "{rows} rows, {node}, {platform}/{arch}, repeat {repeatCount}, warmup {warmupCount}.",
    benchmarkMetaGithub:
      "Local {rows} rows; live GitHub {githubRows} rows, {node}, {platform}/{arch}, repeat {repeatCount}.",
    benchmarkUnavailable: "Benchmark metadata unavailable.",
    benchmarkPending: "Benchmark data is still loading.",
    previousBenchmark: "previous {value} w/s",
    rowCount: "{value} rows",
    copy: {
      "actions.install": "npm install",
      "actions.source": "View source",
      "benchmark.axisFaster": "faster",
      "benchmark.axisSlower": "slower",
      "benchmark.body":
        "The table includes local baseline calls and live GitHub calls that really insert, read, join, and delete rows through the network. GitHub rows include API latency and Git commit time.",
      "benchmark.dataRows": "Data set",
      "benchmark.eyebrow": "Operation timings",
      "benchmark.heading": "What common database calls cost with real data.",
      "benchmark.mode": "Mode",
      "benchmark.operation": "Operation",
      "benchmark.reopen": "Open again",
      "benchmark.resultRows": "Rows returned/changed",
      "benchmark.scenario": "Scenario",
      "benchmark.query": "Lookup/join",
      "benchmark.time": "Time",
      "benchmark.writes": "Writes/s",
      "benchmark.writeMs": "Write time",
      "footer.architecture": "Architecture",
      "footer.benchmarks": "Benchmarks",
      "footer.release": "Release",
      "guarantees.boundary": "Boundary",
      "guarantees.capability": "Capability",
      "guarantees.current": "Current guarantee",
      "guarantees.eyebrow": "Guarantee matrix",
      "guarantees.heading": "GitHub is the durable database store.",
      "guarantees.intro":
        "GitDB stores database state in a GitHub repository. The manifest and mutation logs are the source of truth; derived indexes and snapshots can be rebuilt.",
      "guarantees.row.compaction.boundary": "Local plaintext store",
      "guarantees.row.compaction.capability": "Compaction",
      "guarantees.row.compaction.current":
        "Checkpoint first, manifest advance second, obsolete log deletion last.",
      "guarantees.row.concurrency.boundary": "Not distributed multi-writer OLTP",
      "guarantees.row.concurrency.capability": "Concurrency",
      "guarantees.row.concurrency.current":
        "One writer per opened database, with stale lock recovery and multiple readers.",
      "guarantees.row.durability.boundary": "Manifest sequence and committed log segments",
      "guarantees.row.durability.capability": "Durability",
      "guarantees.row.durability.current":
        "Manifest-gated replay with checkpoint validation on reopen.",
      "guarantees.row.github.boundary": "GitHub latency and rate limits apply",
      "guarantees.row.github.capability": "GitHub database",
      "guarantees.row.github.current": "Writes use Git tree commits and non-force ref updates.",
      "guarantees.row.indexes.boundary": "Derived data for safe equality lookups",
      "guarantees.row.indexes.capability": "Indexes",
      "guarantees.row.indexes.current":
        "Equality indexes rebuild from committed rows and are ignored when stale.",
      "guarantees.row.snapshots.boundary": "Optimization; logs remain authoritative",
      "guarantees.row.snapshots.capability": "Snapshots",
      "guarantees.row.snapshots.current": "Plaintext page snapshots accelerate reopen and review.",
      "guarantees.row.transactions.boundary": "In-process queue plus store commit boundary",
      "guarantees.row.transactions.capability": "Transactions",
      "guarantees.row.transactions.current":
        "Serialized mutations become visible only after manifest advance.",
      "hero.eyebrow": "Serverless RDB on GitHub",
      "hero.lede":
        "GitDB lets a serverless app use a GitHub repository like a small relational database: tables, SQL-style reads, transactions, optional encryption, and real Git commits.",
      "hero.metric.bulk": "Bulk vs single",
      "hero.metric.index": "Indexed select",
      "hero.metric.write": "GitHub writes/s",
      "hero.proof.api.body":
        "Use tables, indexed selects, joins, deletes, and transactions over repository-backed state.",
      "hero.proof.api.title": "RDB-like behavior",
      "hero.proof.audit.body":
        "Plaintext and encrypted data are persisted through Git tree commits.",
      "hero.proof.audit.title": "Real GitHub commits",
      "hero.proof.local.body":
        "Serverless apps write to GitHub directly; there is no hosted database process to run.",
      "hero.proof.local.title": "No database server",
      "hero.repo.commit": "each write becomes a Git commit",
      "hero.repo.label": "github repo",
      "language.label": "Language",
      "nav.benchmarks": "Benchmarks",
      "nav.github": "GitHub",
      "nav.guarantees": "Guarantees",
      "nav.serverless": "Serverless",
      "serverless.eyebrow": "Serverless database",
      "serverless.heading": "Use GitHub as the database, not just file storage.",
      "serverless.intro":
        "GitDB is for apps that cannot or should not run a database server, but still need relational database habits: schema, rows, queries, transactions, and history.",
      "serverless.step.app.body":
        "Extensions, static apps, agents, and tools keep their data in a GitHub repo.",
      "serverless.step.app.title": "App runs serverless",
      "serverless.step.github.body":
        "Manifest and log files are written to the repo, with Git history as the audit trail.",
      "serverless.step.github.title": "GitHub stores the database",
      "serverless.step.rdb.body":
        "Rows, indexes, joins, deletes, and transactions are exposed as database operations.",
      "serverless.step.rdb.title": "GitDB behaves like a small RDB",
    },
  },
  ko: {
    locale: "ko-KR",
    title: "GitDB - GitHub를 애플리케이션 데이터베이스로",
    description: "GitDB는 서버리스 앱이 GitHub 저장소를 RDB처럼 쓰게 해주는 데이터베이스입니다.",
    matrixBoundaryLabel: "경계",
    matrixGuaranteeLabel: "보장",
    benchmarkMeta:
      "{rows} rows, {node}, {platform}/{arch}, 반복 {repeatCount}, 워밍업 {warmupCount}.",
    benchmarkMetaGithub:
      "Local {rows} rows, live GitHub {githubRows} rows, {node}, {platform}/{arch}, 반복 {repeatCount}.",
    benchmarkUnavailable: "벤치마크 정보를 불러오지 못했습니다.",
    benchmarkPending: "벤치마크 데이터를 불러오는 중입니다.",
    previousBenchmark: "이전 기준 {value} w/s",
    rowCount: "{value} rows",
    copy: {
      "actions.install": "npm 설치",
      "actions.source": "소스 보기",
      "benchmark.axisFaster": "빠름",
      "benchmark.axisSlower": "느림",
      "benchmark.body":
        "표에는 local 기준값과 실제 GitHub에 row를 넣고, 읽고, join하고, 지운 네트워크 결과가 함께 들어갑니다. GitHub 행에는 API 왕복과 Git commit 시간이 포함됩니다.",
      "benchmark.dataRows": "데이터셋",
      "benchmark.eyebrow": "작업별 걸린 시간",
      "benchmark.heading": "실제 데이터로 자주 쓰는 DB 작업 시간을 보여줍니다.",
      "benchmark.mode": "모드",
      "benchmark.operation": "작업",
      "benchmark.reopen": "다시 열기",
      "benchmark.resultRows": "반환/변경 row",
      "benchmark.scenario": "시나리오",
      "benchmark.query": "조회/join",
      "benchmark.time": "시간",
      "benchmark.writes": "Writes/s",
      "benchmark.writeMs": "Write 시간",
      "footer.architecture": "아키텍처",
      "footer.benchmarks": "벤치마크",
      "footer.release": "릴리스",
      "guarantees.boundary": "경계",
      "guarantees.capability": "기능",
      "guarantees.current": "현재 보장",
      "guarantees.eyebrow": "보장 매트릭스",
      "guarantees.heading": "GitHub가 durable database store입니다.",
      "guarantees.intro":
        "GitDB는 database state를 GitHub repository에 저장합니다. Manifest와 mutation log가 원본이고, index와 snapshot은 다시 만들 수 있습니다.",
      "guarantees.row.compaction.boundary": "로컬 plaintext store",
      "guarantees.row.compaction.capability": "Compaction",
      "guarantees.row.compaction.current":
        "먼저 checkpoint를 쓰고, 다음에 manifest를 전진시키고, 마지막에 오래된 로그를 지웁니다.",
      "guarantees.row.concurrency.boundary": "분산 multi-writer OLTP가 아닙니다",
      "guarantees.row.concurrency.capability": "동시성",
      "guarantees.row.concurrency.current":
        "열린 database마다 writer 하나를 두고 stale lock recovery와 multiple reader를 지원합니다.",
      "guarantees.row.durability.boundary": "Manifest sequence와 커밋된 log segment",
      "guarantees.row.durability.capability": "내구성",
      "guarantees.row.durability.current":
        "Reopen 시 checkpoint 검증과 manifest 기반 replay로 복구합니다.",
      "guarantees.row.github.boundary": "GitHub latency와 rate limit이 적용됩니다",
      "guarantees.row.github.capability": "GitHub database",
      "guarantees.row.github.current":
        "Write는 Git tree commit과 non-force ref update를 사용합니다.",
      "guarantees.row.indexes.boundary": "안전한 equality lookup을 위한 파생 데이터",
      "guarantees.row.indexes.capability": "Index",
      "guarantees.row.indexes.current":
        "Equality index는 커밋된 row에서 다시 만들 수 있고 stale이면 무시됩니다.",
      "guarantees.row.snapshots.boundary": "최적화이며 로그가 권위 있는 원본입니다",
      "guarantees.row.snapshots.capability": "Snapshot",
      "guarantees.row.snapshots.current":
        "Plaintext page snapshot으로 reopen과 review를 빠르게 합니다.",
      "guarantees.row.transactions.boundary": "In-process queue와 store commit boundary",
      "guarantees.row.transactions.capability": "Transaction",
      "guarantees.row.transactions.current":
        "직렬화된 mutation은 manifest가 전진한 뒤에만 보입니다.",
      "hero.eyebrow": "GitHub 기반 서버리스 RDB",
      "hero.lede":
        "GitDB는 서버리스 앱이 GitHub 저장소를 작은 관계형 데이터베이스처럼 쓰게 해줍니다. Table, SQL식 조회, transaction, 선택적 암호화, 실제 Git commit을 제공합니다.",
      "hero.metric.bulk": "Bulk와 single",
      "hero.metric.index": "Indexed select",
      "hero.metric.write": "GitHub writes/s",
      "hero.proof.api.body":
        "Repository-backed state 위에서 table, indexed select, join, delete, transaction을 사용합니다.",
      "hero.proof.api.title": "RDB처럼 동작",
      "hero.proof.audit.body": "Plaintext/encrypted data가 Git tree commit으로 저장됩니다.",
      "hero.proof.audit.title": "실제 GitHub commit",
      "hero.proof.local.body":
        "서버리스 앱이 GitHub에 직접 write합니다. 따로 띄우는 database process가 없습니다.",
      "hero.proof.local.title": "DB 서버 없음",
      "hero.repo.commit": "write마다 Git commit이 됩니다",
      "hero.repo.label": "github repo",
      "language.label": "언어",
      "nav.benchmarks": "벤치마크",
      "nav.github": "GitHub",
      "nav.guarantees": "보장",
      "nav.serverless": "서버리스",
      "serverless.eyebrow": "서버리스 데이터베이스",
      "serverless.heading": "GitHub를 파일 저장소가 아니라 데이터베이스로 씁니다.",
      "serverless.intro":
        "GitDB는 DB 서버를 둘 수 없거나 두고 싶지 않은 앱을 위한 것입니다. 그래도 schema, row, query, transaction, history 같은 RDB식 습관은 유지합니다.",
      "serverless.step.app.body":
        "Extension, static app, agent, tool이 데이터를 GitHub repo에 둡니다.",
      "serverless.step.app.title": "앱은 서버리스로 실행",
      "serverless.step.github.body":
        "Manifest와 log 파일이 repo에 쓰이고, Git history가 audit trail이 됩니다.",
      "serverless.step.github.title": "GitHub가 데이터베이스 저장소",
      "serverless.step.rdb.body":
        "Row, index, join, delete, transaction을 database operation으로 사용합니다.",
      "serverless.step.rdb.title": "GitDB는 작은 RDB처럼 동작",
    },
  },
}

export const benchmarkLabels = {
  en: {},
  ko: {
    compaction: "로컬 plaintext compaction",
    "github-encrypted": "GitHub encrypted tree commits",
    "github-plaintext": "GitHub plaintext tree commits",
    "local-encrypted": "로컬 encrypted transaction batch",
    "local-plaintext": "로컬 plaintext transaction batch",
    reopen: "로컬 plaintext reopen checkpoint",
    "table-indexed-lookup": "테이블 indexed equality lookup",
    "table-insert": "테이블 insert() single transaction",
    "table-insert-many": "테이블 insertMany bulk transaction",
    "table-upsert-many": "테이블 upsertMany bulk transaction",
    "table-upsert-single": "테이블 upsert() single transaction",
  },
}

export const benchmarkModes = {
  en: {
    encrypted: "Encrypted",
    "github encrypted": "GitHub encrypted",
    "github plaintext": "GitHub plaintext",
    plaintext: "Plaintext",
  },
  ko: {
    encrypted: "암호화",
    "github encrypted": "GitHub 암호화",
    "github plaintext": "GitHub 비암호화",
    plaintext: "비암호화",
  },
}

export const operationLabels = {
  en: {
    "encrypted-delete-filter": "Delete one team's rows",
    "encrypted-insert-batch": "Insert rows in one transaction",
    "encrypted-join": "Join people to teams",
    "encrypted-select-filter": "Select one team's rows",
    "github encrypted-delete-filter": "Delete one team's rows on GitHub",
    "github encrypted-insert-batch": "Insert rows to GitHub",
    "github encrypted-join": "Join rows after GitHub read",
    "github encrypted-select-filter": "Select one team's rows from GitHub",
    "github plaintext-delete-filter": "Delete one team's rows on GitHub",
    "github plaintext-insert-batch": "Insert rows to GitHub",
    "github plaintext-join": "Join rows after GitHub read",
    "github plaintext-select-filter": "Select one team's rows from GitHub",
    "plaintext-delete-filter": "Delete one team's rows",
    "plaintext-insert-batch": "Insert rows in one transaction",
    "plaintext-join": "Join people to teams",
    "plaintext-select-filter": "Select one team's rows",
  },
  ko: {
    "encrypted-delete-filter": "한 팀의 데이터 삭제",
    "encrypted-insert-batch": "한 번에 데이터 넣기",
    "encrypted-join": "사람과 팀 데이터 join",
    "encrypted-select-filter": "한 팀의 데이터 조회",
    "github encrypted-delete-filter": "GitHub에서 한 팀의 데이터 삭제",
    "github encrypted-insert-batch": "GitHub에 데이터 넣기",
    "github encrypted-join": "GitHub에서 읽은 뒤 join",
    "github encrypted-select-filter": "GitHub에서 한 팀의 데이터 조회",
    "github plaintext-delete-filter": "GitHub에서 한 팀의 데이터 삭제",
    "github plaintext-insert-batch": "GitHub에 데이터 넣기",
    "github plaintext-join": "GitHub에서 읽은 뒤 join",
    "github plaintext-select-filter": "GitHub에서 한 팀의 데이터 조회",
    "plaintext-delete-filter": "한 팀의 데이터 삭제",
    "plaintext-insert-batch": "한 번에 데이터 넣기",
    "plaintext-join": "사람과 팀 데이터 join",
    "plaintext-select-filter": "한 팀의 데이터 조회",
  },
}
