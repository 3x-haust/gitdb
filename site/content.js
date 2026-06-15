export const languages = ["en", "ko"]

export const content = {
  en: {
    locale: "en-US",
    title: "GitDB - Git as a database runtime",
    description:
      "GitDB is a local database runtime with table APIs, manifest-gated logs, page snapshots, equality indexes, compaction, and GitHub audit sync.",
    matrixBoundaryLabel: "Boundary",
    matrixGuaranteeLabel: "Guarantee",
    benchmarkMeta:
      "{rows} rows, {node}, {platform}/{arch}, repeat {repeatCount}, warmup {warmupCount}.",
    benchmarkUnavailable: "Benchmark metadata unavailable.",
    benchmarkPending: "Benchmark evidence pending.",
    previousBenchmark: "previous {value} w/s",
    copy: {
      "actions.api": "API docs",
      "actions.install": "npm install",
      "actions.source": "View source",
      "api.eyebrow": "First-party GitDB",
      "api.noteLocal": "Local reads and writes stay inside the runtime.",
      "api.noteRemote": "GitHub receives committed database state as auditable Git history.",
      "api.subtitle": "Use GitDB tables for app code and bulk methods for throughput.",
      "benchmark.axisFaster": "faster",
      "benchmark.axisSlower": "slower",
      "benchmark.eyebrow": "Measured performance",
      "benchmark.heading": "Benchmarks include the slow path and the intended bulk path.",
      "benchmark.reopen": "Reopen ms",
      "benchmark.scenario": "Scenario",
      "benchmark.query": "Query ms",
      "benchmark.writes": "Writes/s",
      "benchmark.writeMs": "Write ms",
      "footer.architecture": "Architecture",
      "footer.benchmarks": "Benchmarks",
      "footer.release": "Release",
      "guarantees.boundary": "Boundary",
      "guarantees.capability": "Capability",
      "guarantees.current": "Current guarantee",
      "guarantees.eyebrow": "Guarantee matrix",
      "guarantees.heading": "Storage-engine boundaries are explicit.",
      "guarantees.intro":
        "GitDB is scoped as a single-writer local runtime with durable, auditable repository sync. Derived data can be rebuilt; committed logs and manifests are the source of truth.",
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
      "guarantees.row.github.boundary": "Audit storage, not SELECT hot path",
      "guarantees.row.github.capability": "GitHub sync",
      "guarantees.row.github.current":
        "Remote writes use Git tree commits and non-force ref updates.",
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
      "hero.eyebrow": "Git repo as database storage",
      "hero.lede":
        "A table-first local database runtime that writes committed state into a GitHub repository, without putting every query on the network path.",
      "hero.metric.bulk": "Bulk upsert",
      "hero.metric.index": "Indexed lookup",
      "hero.metric.write": "Local batch writes/s",
      "hero.proof.api.body":
        "App code uses GitDB tables directly: no ORM-style compatibility layer, no fake SQL server surface.",
      "hero.proof.api.title": "Only GitDB API",
      "hero.proof.audit.body":
        "Plaintext and encrypted examples write real commits into a separate database repo.",
      "hero.proof.audit.title": "GitHub-backed audit",
      "hero.proof.local.body":
        "Reads, writes, indexes, snapshots, and compaction run locally; GitHub is durable history.",
      "hero.proof.local.title": "Local runtime first",
      "language.label": "Language",
      "nav.api": "API",
      "nav.benchmarks": "Benchmarks",
      "nav.github": "GitHub",
      "nav.guarantees": "Guarantees",
      "nav.runtime": "Runtime",
      "runtime.eyebrow": "Runtime shape",
      "runtime.heading": "GitHub stores history; GitDB owns the database runtime.",
      "runtime.step.api.body": "Tables, insertMany(), upsertMany(), and direct SQL queries.",
      "runtime.step.api.title": "Table API",
      "runtime.step.audit.body":
        "Git tree commits sync durable state without putting queries on the network path.",
      "runtime.step.audit.title": "Remote audit",
      "runtime.step.engine.body":
        "SQL execution, serialized mutations, equality indexes, and reopen snapshots.",
      "runtime.step.engine.title": "Local engine",
      "runtime.step.store.body":
        "Manifest-gated mutation logs, page snapshots, compaction, and encrypted files.",
      "runtime.step.store.title": "Storage boundary",
    },
  },
  ko: {
    locale: "ko-KR",
    title: "GitDB - Git을 데이터베이스 런타임으로",
    description:
      "GitDB는 테이블 API, manifest 기반 로그, 페이지 스냅샷, equality index, compaction, GitHub audit sync를 제공하는 로컬 데이터베이스 런타임입니다.",
    matrixBoundaryLabel: "경계",
    matrixGuaranteeLabel: "보장",
    benchmarkMeta:
      "{rows} rows, {node}, {platform}/{arch}, 반복 {repeatCount}, 워밍업 {warmupCount}.",
    benchmarkUnavailable: "벤치마크 메타데이터를 불러오지 못했습니다.",
    benchmarkPending: "벤치마크 근거를 기다리는 중입니다.",
    previousBenchmark: "이전 기준 {value} w/s",
    copy: {
      "actions.api": "API 문서",
      "actions.install": "npm 설치",
      "actions.source": "소스 보기",
      "api.eyebrow": "GitDB 전용 API",
      "api.noteLocal": "읽기와 쓰기는 런타임 안에서 로컬로 처리됩니다.",
      "api.noteRemote": "GitHub에는 커밋된 DB 상태가 검증 가능한 Git 이력으로 남습니다.",
      "api.subtitle": "앱 코드는 GitDB 테이블을 쓰고, 처리량이 필요한 곳은 bulk 메서드를 씁니다.",
      "benchmark.axisFaster": "빠름",
      "benchmark.axisSlower": "느림",
      "benchmark.eyebrow": "측정된 성능",
      "benchmark.heading": "느린 경로와 의도된 bulk 경로를 같이 벤치마크합니다.",
      "benchmark.reopen": "Reopen ms",
      "benchmark.scenario": "시나리오",
      "benchmark.query": "Query ms",
      "benchmark.writes": "Writes/s",
      "benchmark.writeMs": "Write ms",
      "footer.architecture": "아키텍처",
      "footer.benchmarks": "벤치마크",
      "footer.release": "릴리스",
      "guarantees.boundary": "경계",
      "guarantees.capability": "기능",
      "guarantees.current": "현재 보장",
      "guarantees.eyebrow": "보장 매트릭스",
      "guarantees.heading": "스토리지 엔진의 경계를 명확히 둡니다.",
      "guarantees.intro":
        "GitDB는 durable하고 audit 가능한 repository sync를 가진 single-writer 로컬 런타임입니다. 파생 데이터는 다시 만들 수 있고, 커밋된 로그와 manifest가 진짜 원본입니다.",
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
      "guarantees.row.github.boundary": "SELECT hot path가 아니라 audit storage",
      "guarantees.row.github.capability": "GitHub sync",
      "guarantees.row.github.current":
        "원격 쓰기는 Git tree commit과 non-force ref update를 사용합니다.",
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
      "hero.eyebrow": "Git repo를 데이터베이스 저장소로",
      "hero.lede":
        "모든 쿼리마다 네트워크 왕복을 만들지 않고, 커밋된 상태를 GitHub repository에 남기는 table-first 로컬 데이터베이스 런타임입니다.",
      "hero.metric.bulk": "Bulk upsert",
      "hero.metric.index": "Indexed lookup",
      "hero.metric.write": "로컬 batch writes/s",
      "hero.proof.api.body":
        "앱 코드는 GitDB 테이블을 직접 씁니다. ORM식 호환 계층이나 가짜 SQL 서버 표면은 없습니다.",
      "hero.proof.api.title": "GitDB API만",
      "hero.proof.audit.body":
        "암호화/비암호화 예제는 별도 database repo에 실제 commit을 남깁니다.",
      "hero.proof.audit.title": "GitHub audit",
      "hero.proof.local.body":
        "읽기, 쓰기, index, snapshot, compaction은 로컬에서 돌고 GitHub는 durable history입니다.",
      "hero.proof.local.title": "로컬 런타임 우선",
      "language.label": "언어",
      "nav.api": "API",
      "nav.benchmarks": "벤치마크",
      "nav.github": "GitHub",
      "nav.guarantees": "보장",
      "nav.runtime": "런타임",
      "runtime.eyebrow": "런타임 구조",
      "runtime.heading": "GitHub는 이력을 저장하고, 데이터베이스 런타임은 GitDB가 담당합니다.",
      "runtime.step.api.body": "Table, insertMany(), upsertMany(), 직접 SQL query를 제공합니다.",
      "runtime.step.api.title": "Table API",
      "runtime.step.audit.body":
        "Git tree commit으로 durable state를 sync하고 query hot path에는 네트워크를 넣지 않습니다.",
      "runtime.step.audit.title": "원격 audit",
      "runtime.step.engine.body":
        "SQL 실행, 직렬화된 mutation, equality index, reopen snapshot을 처리합니다.",
      "runtime.step.engine.title": "로컬 엔진",
      "runtime.step.store.body":
        "Manifest 기반 mutation log, page snapshot, compaction, encrypted file을 관리합니다.",
      "runtime.step.store.title": "스토리지 경계",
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
