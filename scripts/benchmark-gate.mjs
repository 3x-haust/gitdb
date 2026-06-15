import { execFile } from "node:child_process"
import { readFile } from "node:fs/promises"
import { promisify } from "node:util"

const execFileAsync = promisify(execFile)

const CURRENT_REQUIRED_SCENARIOS = [
  "local-plaintext",
  "local-encrypted",
  "table-upsert-single",
  "table-insert",
  "table-insert-many",
  "table-upsert-many",
  "table-indexed-lookup",
  "reopen",
  "compaction",
]

const COMPLETE_REQUIRED_SCENARIOS = CURRENT_REQUIRED_SCENARIOS
const GITHUB_REQUIRED_SCENARIOS = [
  ...COMPLETE_REQUIRED_SCENARIOS,
  "github-plaintext",
  "github-encrypted",
]
const REQUIRED_OPERATION_KEYS = [
  "plaintext-insert-batch",
  "plaintext-select-filter",
  "plaintext-join",
  "plaintext-delete-filter",
  "encrypted-insert-batch",
  "encrypted-select-filter",
  "encrypted-join",
  "encrypted-delete-filter",
]
const GITHUB_REQUIRED_OPERATION_KEYS = [
  ...REQUIRED_OPERATION_KEYS,
  "github plaintext-insert-batch",
  "github plaintext-select-filter",
  "github plaintext-join",
  "github plaintext-delete-filter",
  "github encrypted-insert-batch",
  "github encrypted-select-filter",
  "github encrypted-join",
  "github encrypted-delete-filter",
]

const THRESHOLDS = {
  joinMs: 30_000,
  operationMs: 120_000,
  reopenMs: 60_000,
  writeMs: 120_000,
  writesPerSecond: 0.01,
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error)
  console.error(`benchmark gate failed: ${message}`)
  process.exitCode = 1
})

async function main() {
  const options = parseArgs(process.argv.slice(2))
  const text =
    options.input === undefined ? await runLocalBenchmark() : await readFile(options.input, "utf8")
  const evidence = parseEvidence(text)
  const required = requiredScenarios(options.profile)
  const requiredOperations = requiredOperationKeys(options.profile)
  const rowsByKey = new Map(evidence.results.map((row) => [scenarioKey(row.label), row]))
  const operationsByKey = new Map(evidence.operations.map((row) => [row.key, row]))
  const checked = []

  for (const key of required) {
    const row = rowsByKey.get(key)
    if (row === undefined) {
      throw new Error(`missing scenario: ${key}`)
    }
    checkThresholds(key, row)
    checked.push(key)
  }
  for (const key of requiredOperations) {
    const row = operationsByKey.get(key)
    if (row === undefined) {
      throw new Error(`missing operation benchmark: ${key}`)
    }
    checkOperationThresholds(key, row)
  }

  process.stdout.write(
    [
      "benchmark gate passed",
      `profile: ${options.profile}`,
      `repeat count: ${evidence.metadata.repeatCount}`,
      `checked scenarios: ${checked.join(", ")}`,
      `checked operations: ${requiredOperations.join(", ")}`,
    ].join("\n"),
  )
  process.stdout.write("\n")
}

function parseArgs(args) {
  const options = { input: undefined, profile: "current" }
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (arg === "--input") {
      options.input = requiredValue(args, index, arg)
      index += 1
      continue
    }
    if (arg === "--profile") {
      options.profile = profileValue(requiredValue(args, index, arg))
      index += 1
      continue
    }
    throw new Error(`unknown argument: ${arg}`)
  }
  return options
}

function requiredValue(args, index, flag) {
  const value = args[index + 1]
  if (value === undefined || value.startsWith("--")) {
    throw new Error(`${flag} requires a value`)
  }
  return value
}

function profileValue(value) {
  if (value === "current" || value === "complete" || value === "github") {
    return value
  }
  throw new Error("--profile must be current, complete, or github")
}

function requiredScenarios(profile) {
  if (profile === "github") {
    return GITHUB_REQUIRED_SCENARIOS
  }
  return profile === "complete" ? COMPLETE_REQUIRED_SCENARIOS : CURRENT_REQUIRED_SCENARIOS
}

function requiredOperationKeys(profile) {
  return profile === "github" ? GITHUB_REQUIRED_OPERATION_KEYS : REQUIRED_OPERATION_KEYS
}

async function runLocalBenchmark() {
  const { stdout } = await execFileAsync(process.execPath, ["scripts/benchmark.mjs", "--json"], {
    env: process.env,
    maxBuffer: 10 * 1024 * 1024,
  })
  return stdout
}

function parseEvidence(text) {
  const parsed = JSON.parse(text)
  const rows = benchmarkRows(parsed)
  return {
    metadata: Array.isArray(parsed) ? { repeatCount: 1 } : metadata(parsed.metadata),
    operations: Array.isArray(parsed) ? [] : operationRows(parsed.operations),
    results: rows.map((row) => normalizeRow(row)),
  }
}

function benchmarkRows(parsed) {
  if (Array.isArray(parsed)) {
    return parsed
  }
  if (typeof parsed !== "object" || parsed === null) {
    throw new Error("benchmark JSON must be an array or contain a results array")
  }
  if (Array.isArray(parsed.results)) {
    return parsed.results
  }
  if (Array.isArray(parsed.scenarios)) {
    return parsed.scenarios
  }
  throw new Error("benchmark JSON must be an array or contain a results array")
}

function metadata(value) {
  if (value === undefined) {
    return { repeatCount: 1 }
  }
  if (typeof value !== "object" || value === null) {
    throw new Error("metadata must be an object")
  }
  const repeatCount = Number(value.repeatCount)
  if (!Number.isInteger(repeatCount) || repeatCount <= 0) {
    throw new Error("metadata.repeatCount must be a positive integer")
  }
  return { repeatCount }
}

function normalizeRow(value) {
  if (typeof value !== "object" || value === null) {
    throw new Error("benchmark row must be an object")
  }
  return {
    joinMs: positiveFiniteNumber(value.joinMs, "joinMs"),
    label: label(value.label),
    reopenMs: positiveFiniteNumber(value.reopenMs, "reopenMs"),
    rows: positiveInteger(value.rows, "rows"),
    writeMs: positiveFiniteNumber(value.writeMs, "writeMs"),
    writesPerSecond: positiveFiniteNumber(value.writesPerSecond, "writesPerSecond"),
  }
}

function operationRows(value) {
  if (!Array.isArray(value)) {
    return []
  }
  return value.map((row) => normalizeOperation(row))
}

function normalizeOperation(value) {
  if (typeof value !== "object" || value === null) {
    throw new Error("operation row must be an object")
  }
  return {
    key: label(value.key),
    mode: label(value.mode),
    operation: label(value.operation),
    resultRows: positiveInteger(value.resultRows, "operation resultRows"),
    rows: positiveInteger(value.rows, "operation rows"),
    timeMs: positiveFiniteNumber(value.timeMs, "operation timeMs"),
  }
}

function label(value) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error("label must be a non-empty string")
  }
  return value
}

function positiveInteger(value, field) {
  const parsed = Number(value)
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${field} must be a positive integer`)
  }
  return parsed
}

function positiveFiniteNumber(value, field) {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${field} must be a positive number`)
  }
  return parsed
}

function scenarioKey(label) {
  const normalized = label.toLowerCase()
  if (normalized.includes("upsert()")) return "table-upsert-single"
  if (normalized.includes("insertmany") || normalized.includes("insert many"))
    return "table-insert-many"
  if (normalized.includes("upsertmany") || normalized.includes("upsert many"))
    return "table-upsert-many"
  if (normalized.includes("insert()")) return "table-insert"
  if (normalized.includes("indexed")) return "table-indexed-lookup"
  if (normalized.includes("compaction")) return "compaction"
  if (normalized.includes("reopen checkpoint")) return "reopen"
  if (normalized.startsWith("local plaintext")) return "local-plaintext"
  if (normalized.startsWith("local encrypted")) return "local-encrypted"
  if (normalized.startsWith("github plaintext")) return "github-plaintext"
  if (normalized.startsWith("github encrypted")) return "github-encrypted"
  return normalized.replaceAll(/\s+/g, "-")
}

function checkThresholds(key, row) {
  if (row.writeMs > THRESHOLDS.writeMs) {
    throw new Error(`${key} writeMs ${row.writeMs} exceeds ${THRESHOLDS.writeMs}`)
  }
  if (row.joinMs > THRESHOLDS.joinMs) {
    throw new Error(`${key} joinMs ${row.joinMs} exceeds ${THRESHOLDS.joinMs}`)
  }
  if (row.reopenMs > THRESHOLDS.reopenMs) {
    throw new Error(`${key} reopenMs ${row.reopenMs} exceeds ${THRESHOLDS.reopenMs}`)
  }
  if (row.writesPerSecond < THRESHOLDS.writesPerSecond) {
    throw new Error(
      `${key} writesPerSecond ${row.writesPerSecond} is below ${THRESHOLDS.writesPerSecond}`,
    )
  }
}

function checkOperationThresholds(key, row) {
  if (row.timeMs > THRESHOLDS.operationMs) {
    throw new Error(`${key} timeMs ${row.timeMs} exceeds ${THRESHOLDS.operationMs}`)
  }
}
