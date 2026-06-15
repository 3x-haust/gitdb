export const languages = ["en", "ko"]

export const content = {
  en: {
    locale: "en-US",
    title: "GitDB - GitHub as an application database",
    description:
      "GitDB lets extensions, static apps, agents, and small tools use a GitHub repository as their database.",
    matrixBoundaryLabel: "Boundary",
    matrixGuaranteeLabel: "Guarantee",
    benchmarkMeta:
      "{rows} rows, {node}, {platform}/{arch}, repeat {repeatCount}, warmup {warmupCount}.",
    benchmarkUnavailable: "Benchmark metadata unavailable.",
    benchmarkPending: "Benchmark data is still loading.",
    previousBenchmark: "previous {value} w/s",
    rowCount: "{value} rows",
    copy: {
      "actions.api": "API docs",
      "actions.install": "npm install",
      "actions.source": "View source",
      "api.eyebrow": "Browser-ready GitDB",
      "api.noteLocal": "Queries run after GitDB opens and replays committed GitHub state.",
      "api.noteRemote": "Writes become Git commits in the database repository.",
      "api.subtitle": "Use the browser entrypoint when the app has no server.",
      "benchmark.axisFaster": "faster",
      "benchmark.axisSlower": "slower",
      "benchmark.body":
        "Each row shows a real call against a 250-row database. GitHub writes are slower because they are commits; these local numbers show the client runtime cost before network latency.",
      "benchmark.dataRows": "Data set",
      "benchmark.eyebrow": "Operation timings",
      "benchmark.heading": "What common database calls cost on this machine.",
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
        "GitDB stores committed database state in a GitHub repository. The manifest and mutation logs are the source of truth; derived indexes and snapshots can be rebuilt.",
      "guarantees.row.compaction.boundary": "Local plaintext store",
      "guarantees.row.compaction.capability": "Compaction",
      "guarantees.row.compaction.current":
        "Checkpoint first, manifest advance second, obsolete log deletion last.",
      "guarantees.row.concurrency.boundary": "Not distributed multi-writer OLTP",
      "guarantees.row.concurrency.capability": "Concurrency",
      "guarantees.row.concurrency.current":
        "Local single writer with stale lock recovery and multiple readers.",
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
      "hero.eyebrow": "GitHub repository as database",
      "hero.lede":
        "Use GitHub as app storage from an extension, static app, agent, or small internal tool. GitDB adds tables, SQL, transactions, optional encryption, and real Git commits.",
      "hero.metric.bulk": "Bulk vs single",
      "hero.metric.index": "Indexed select",
      "hero.metric.write": "Plaintext writes/s",
      "hero.proof.api.body":
        "App code uses GitDB tables directly: no ORM-style compatibility layer, no fake SQL server surface.",
      "hero.proof.api.title": "GitDB API only",
      "hero.proof.audit.body":
        "Plaintext and encrypted stores write manifest/log state through Git tree commits.",
      "hero.proof.audit.title": "Real GitHub commits",
      "hero.proof.local.body":
        "The browser export uses fetch and Web Crypto, so extension service workers can write directly to GitHub.",
      "hero.proof.local.title": "Serverless client",
      "language.label": "Language",
      "nav.api": "API",
      "nav.benchmarks": "Benchmarks",
      "nav.github": "GitHub",
      "nav.guarantees": "Guarantees",
      "nav.runtime": "Runtime",
      "runtime.eyebrow": "Runtime shape",
      "runtime.heading": "GitHub is the database repository; GitDB is the client runtime.",
      "runtime.step.api.body": "Tables, insertMany(), upsertMany(), and direct SQL queries.",
      "runtime.step.api.title": "Client API",
      "runtime.step.audit.body":
        "Git tree commits advance manifest and log state in the repository.",
      "runtime.step.audit.title": "Git commits",
      "runtime.step.engine.body":
        "SQL execution, serialized mutations, equality indexes, and replay on open.",
      "runtime.step.engine.title": "Client runtime",
      "runtime.step.store.body":
        "GitHub plaintext or encrypted manifest/log files are the persisted database.",
      "runtime.step.store.title": "Repository store",
    },
  },
  ko: {
    locale: "ko-KR",
    title: "GitDB - GitHub를 애플리케이션 데이터베이스로",
    description:
      "GitDB는 extension, static app, agent, 작은 tool이 GitHub 저장소를 데이터베이스로 쓰게 해줍니다.",
    matrixBoundaryLabel: "경계",
    matrixGuaranteeLabel: "보장",
    benchmarkMeta:
      "{rows} rows, {node}, {platform}/{arch}, 반복 {repeatCount}, 워밍업 {warmupCount}.",
    benchmarkUnavailable: "벤치마크 정보를 불러오지 못했습니다.",
    benchmarkPending: "벤치마크 데이터를 불러오는 중입니다.",
    previousBenchmark: "이전 기준 {value} w/s",
    rowCount: "{value} rows",
    copy: {
      "actions.api": "API 문서",
      "actions.install": "npm 설치",
      "actions.source": "소스 보기",
      "api.eyebrow": "브라우저용 GitDB",
      "api.noteLocal": "GitDB가 GitHub 상태를 열고 replay한 뒤 query를 실행합니다.",
      "api.noteRemote": "Write는 database repository의 Git commit이 됩니다.",
      "api.subtitle": "서버가 없는 앱에서는 browser entrypoint를 씁니다.",
      "benchmark.axisFaster": "빠름",
      "benchmark.axisSlower": "느림",
      "benchmark.body":
        "각 행은 250-row 데이터베이스에서 실제로 호출한 작업입니다. GitHub write는 commit이라 네트워크 시간이 더해지고, 아래 숫자는 그 전에 드는 client runtime 비용입니다.",
      "benchmark.dataRows": "데이터셋",
      "benchmark.eyebrow": "작업별 걸린 시간",
      "benchmark.heading": "자주 쓰는 DB 작업이 이 환경에서 얼마나 걸리는지 보여줍니다.",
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
        "GitDB는 커밋된 database state를 GitHub repository에 저장합니다. Manifest와 mutation log가 원본이고, index와 snapshot은 다시 만들 수 있습니다.",
      "guarantees.row.compaction.boundary": "로컬 plaintext store",
      "guarantees.row.compaction.capability": "Compaction",
      "guarantees.row.compaction.current":
        "먼저 checkpoint를 쓰고, 다음에 manifest를 전진시키고, 마지막에 오래된 로그를 지웁니다.",
      "guarantees.row.concurrency.boundary": "분산 multi-writer OLTP가 아닙니다",
      "guarantees.row.concurrency.capability": "동시성",
      "guarantees.row.concurrency.current":
        "로컬 single writer와 stale lock recovery, multiple reader를 지원합니다.",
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
      "hero.eyebrow": "GitHub 저장소를 데이터베이스로",
      "hero.lede":
        "Extension, static app, agent, 작은 내부 tool에서 GitHub를 앱 저장소로 씁니다. GitDB는 table, SQL, transaction, 선택적 암호화, 실제 Git commit을 제공합니다.",
      "hero.metric.bulk": "Bulk와 single",
      "hero.metric.index": "Indexed select",
      "hero.metric.write": "Plaintext writes/s",
      "hero.proof.api.body":
        "앱 코드는 GitDB 테이블을 직접 씁니다. ORM식 호환 계층이나 가짜 SQL 서버 표면은 없습니다.",
      "hero.proof.api.title": "GitDB API만",
      "hero.proof.audit.body":
        "Plaintext/encrypted store가 manifest와 log를 Git tree commit으로 씁니다.",
      "hero.proof.audit.title": "실제 GitHub commit",
      "hero.proof.local.body":
        "Browser export는 fetch와 Web Crypto만 써서 extension service worker에서도 GitHub에 직접 씁니다.",
      "hero.proof.local.title": "서버 없는 client",
      "language.label": "언어",
      "nav.api": "API",
      "nav.benchmarks": "벤치마크",
      "nav.github": "GitHub",
      "nav.guarantees": "보장",
      "nav.runtime": "런타임",
      "runtime.eyebrow": "런타임 구조",
      "runtime.heading": "GitHub는 database repository이고, GitDB는 client runtime입니다.",
      "runtime.step.api.body": "Table, insertMany(), upsertMany(), 직접 SQL query를 제공합니다.",
      "runtime.step.api.title": "Client API",
      "runtime.step.audit.body":
        "Git tree commit으로 manifest와 log state를 repository에 전진시킵니다.",
      "runtime.step.audit.title": "Git commit",
      "runtime.step.engine.body":
        "SQL 실행, 직렬화된 mutation, equality index, open 시 replay를 처리합니다.",
      "runtime.step.engine.title": "Client runtime",
      "runtime.step.store.body":
        "GitHub plaintext/encrypted manifest와 log 파일이 persisted database입니다.",
      "runtime.step.store.title": "Repository store",
    },
  },
}

export const benchmarkLabels = {
  en: {},
  ko: {
    compaction: "로컬 plaintext compaction",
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
    plaintext: "Plaintext",
  },
  ko: {
    encrypted: "암호화",
    plaintext: "비암호화",
  },
}

export const operationLabels = {
  en: {
    "encrypted-delete-filter": "Delete one team's rows",
    "encrypted-insert-batch": "Insert rows in one transaction",
    "encrypted-join": "Join people to teams",
    "encrypted-select-filter": "Select one team's rows",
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
    "plaintext-delete-filter": "한 팀의 데이터 삭제",
    "plaintext-insert-batch": "한 번에 데이터 넣기",
    "plaintext-join": "사람과 팀 데이터 join",
    "plaintext-select-filter": "한 팀의 데이터 조회",
  },
}
