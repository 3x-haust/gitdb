import { arch, cpus, platform, release } from "node:os"
import {
  benchCompaction,
  benchEngine,
  benchGitHubEncrypted,
  benchGitHubOperationTimings,
  benchGitHubPlaintext,
  benchOperationTimings,
  benchReopen,
  benchTableIndexedLookup,
  benchTableInsertMany,
  benchTableInsertSingle,
  benchTableUpsertMany,
  benchTableUpsertSingle,
} from "./benchmark-scenarios.mjs"
import { formatMarkdown, numberEnv, result, scenarioKey, writeJson } from "./benchmark-utils.mjs"

const args = new Set(process.argv.slice(2))
const rows = numberEnv("GITDB_BENCH_ROWS", 250)
const githubRows = numberEnv("GITDB_BENCH_GITHUB_ROWS", 25)
const repeatCount = numberEnv("GITDB_BENCH_REPEAT", 1)
const warmupCount = numberEnv("GITDB_BENCH_WARMUP", 0)
const snapshotPolicy = { mode: "interval", mutations: 100 }

const localScenarios = [
  () => benchEngine({ rows, snapshotPolicy }),
  () => benchEngine({ encrypted: true, rows }),
  () => benchTableUpsertSingle({ rows, snapshotPolicy }),
  () => benchTableInsertSingle({ rows, snapshotPolicy }),
  () => benchTableInsertMany({ rows, snapshotPolicy }),
  () => benchTableUpsertMany({ rows, snapshotPolicy }),
  () => benchTableIndexedLookup({ rows, snapshotPolicy }),
  () => benchReopen({ rows, snapshotPolicy }),
  () => benchCompaction({ rows, snapshotPolicy }),
]

const githubScenarios = [
  () => benchGitHubPlaintext(githubRows),
  () => benchGitHubEncrypted(githubRows),
]
const results = await runBenchmarkPlan(localScenarios)
let operations = [
  ...(await benchOperationTimings({ rows, snapshotPolicy })),
  ...(await benchOperationTimings({ encrypted: true, rows })),
]

if (args.has("--github")) {
  results.push(...(await runBenchmarkPlan(githubScenarios)))
  operations = [
    ...(await benchGitHubOperationTimings({ rows: githubRows })),
    ...(await benchGitHubOperationTimings({ encrypted: true, rows: githubRows })),
    ...operations,
  ]
}

const evidence = {
  metadata: benchmarkMetadata(),
  operations,
  results,
}

if (process.env.GITDB_BENCH_OUTPUT !== undefined) {
  await writeJson(process.env.GITDB_BENCH_OUTPUT, evidence)
}

if (process.env.GITDB_SITE_OUTPUT !== undefined) {
  await writeJson(process.env.GITDB_SITE_OUTPUT, {
    generatedAt: evidence.metadata.generatedAt,
    metadata: evidence.metadata,
    operations,
    scenarios: results.map((row) => ({ ...row, key: scenarioKey(row.label) })),
  })
}

process.stdout.write(
  args.has("--json")
    ? `${JSON.stringify(evidence, null, 2)}\n`
    : formatMarkdown(results, evidence.metadata, operations),
)

async function runBenchmarkPlan(scenarios) {
  const rows = []
  for (const scenario of scenarios) {
    for (let index = 0; index < warmupCount; index += 1) {
      await scenario()
    }
    rows.push(averageResults(await repeatScenario(scenario)))
  }
  return rows
}

async function repeatScenario(scenario) {
  const rows = []
  for (let index = 0; index < repeatCount; index += 1) {
    rows.push(await scenario())
  }
  return rows
}

function averageResults(rows) {
  const first = rows[0]
  if (first === undefined) {
    throw new Error("repeat count must produce at least one benchmark row")
  }
  const averagedWriteMs = average(rows.map((row) => row.writeMs))
  const averagedJoinMs = average(rows.map((row) => row.joinMs))
  const averagedReopenMs = average(rows.map((row) => row.reopenMs))
  return result(first.label, first.rows, averagedWriteMs, averagedJoinMs, averagedReopenMs)
}

function average(values) {
  return values.reduce((sum, value) => sum + value, 0) / values.length
}

function benchmarkMetadata() {
  return {
    arch: arch(),
    cpu: cpus()[0]?.model ?? "unknown",
    generatedAt: new Date().toISOString(),
    node: process.version,
    platform: platform(),
    release: release(),
    githubNetwork: args.has("--github"),
    githubRows: args.has("--github") ? githubRows : null,
    repeatCount,
    rows,
    warmupCount,
  }
}
