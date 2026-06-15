export { formatComparisonMarkdown } from "./benchmark-report-format.mjs"

export function parseBenchmarkOutput(text) {
  return parseBenchmarkEvidence(text).results
}

export function parseBenchmarkEvidence(text) {
  const trimmed = text.trim()
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    return parseJsonEvidence(trimmed)
  }
  return { metadata: null, results: parseMarkdownResults(text) }
}

export function buildBenchmarkEvidence({
  baseline,
  baselineLabel,
  baselineSource,
  current,
  currentLabel,
  currentMetadata,
  currentOperations,
  currentSource,
}) {
  const baselineByKey = new Map()
  for (const row of baseline) {
    baselineByKey.set(scenarioKey(row.label), row)
  }

  const comparisons = []
  for (const currentRow of current) {
    const key = scenarioKey(currentRow.label)
    const baselineRow = baselineByKey.get(key)
    if (baselineRow !== undefined) {
      comparisons.push(compareRows(key, baselineRow, currentRow))
    }
  }

  if (comparisons.length === 0) {
    throw new Error("no comparable benchmark rows found")
  }

  return {
    baseline: {
      label: baselineLabel,
      source: baselineSource,
    },
    comparisons,
    current: {
      label: currentLabel,
      metadata: currentMetadata ?? null,
      source: currentSource,
    },
    generatedAt: new Date().toISOString(),
    headline: headline(comparisons),
    operations: currentOperations ?? [],
    scenarios: current.map((row) => ({ ...row, key: siteScenarioKey(row.label) })),
  }
}

function parseJsonEvidence(text) {
  const parsed = JSON.parse(text)
  const rows = jsonRows(parsed)
  const metadata = Array.isArray(parsed) ? null : jsonMetadata(parsed.metadata)
  const operations = Array.isArray(parsed) ? [] : jsonOperations(parsed.operations)
  return { metadata, operations, results: rows.map((row) => normalizeResult(row)) }
}

function jsonRows(parsed) {
  const rows = Array.isArray(parsed) ? parsed : parsed.results
  if (!Array.isArray(rows)) {
    throw new Error("benchmark JSON must be an array or contain a results array")
  }
  return rows
}

function jsonMetadata(value) {
  if (value === undefined) {
    return null
  }
  if (typeof value !== "object" || value === null) {
    throw new Error("metadata must be an object")
  }
  return value
}

function jsonOperations(value) {
  if (value === undefined) {
    return []
  }
  if (!Array.isArray(value)) {
    throw new Error("operations must be an array")
  }
  return value.map((row) => normalizeOperation(row))
}

function parseMarkdownResults(text) {
  const results = []
  for (const line of text.split("\n")) {
    if (!line.trim().startsWith("|")) {
      continue
    }
    const cells = line
      .split("|")
      .slice(1, -1)
      .map((cell) => cell.replaceAll("`", "").trim())
    if (cells.length < 6 || cells[0] === "Scenario" || cells[0].startsWith("---")) {
      continue
    }
    const row = normalizeMarkdownRow(cells)
    if (row !== undefined) {
      results.push(row)
    }
  }
  if (results.length === 0) {
    throw new Error("no benchmark rows found")
  }
  return results
}

function normalizeMarkdownRow(cells) {
  const rows = parseFiniteNumber(cells[1])
  const writeMs = parseFiniteNumber(cells[2])
  const writesPerSecond = parseFiniteNumber(cells[3])
  const joinMs = parseFiniteNumber(cells[4])
  const reopenMs = parseFiniteNumber(cells[5])
  if (
    rows === undefined ||
    writeMs === undefined ||
    writesPerSecond === undefined ||
    joinMs === undefined ||
    reopenMs === undefined
  ) {
    return undefined
  }
  return {
    joinMs,
    label: cells[0],
    reopenMs,
    rows,
    writeMs,
    writesPerSecond,
  }
}

function normalizeResult(row) {
  return {
    joinMs: finiteNumber(row.joinMs, "joinMs"),
    label: String(row.label),
    reopenMs: finiteNumber(row.reopenMs, "reopenMs"),
    rows: finiteNumber(row.rows, "rows"),
    writeMs: finiteNumber(row.writeMs, "writeMs"),
    writesPerSecond: finiteNumber(row.writesPerSecond, "writesPerSecond"),
  }
}

function normalizeOperation(row) {
  return {
    key: nonEmptyString(row.key, "operation key"),
    mode: nonEmptyString(row.mode, "operation mode"),
    operation: nonEmptyString(row.operation, "operation"),
    resultRows: finiteNumber(row.resultRows, "operation resultRows"),
    rows: finiteNumber(row.rows, "operation rows"),
    timeMs: finiteNumber(row.timeMs, "operation timeMs"),
  }
}

function compareRows(key, baselineRow, currentRow) {
  return {
    baseline: baselineRow,
    current: currentRow,
    joinMsChangePct: latencyChangePct(baselineRow.joinMs, currentRow.joinMs),
    key,
    reopenMsChangePct: latencyChangePct(baselineRow.reopenMs, currentRow.reopenMs),
    rows: currentRow.rows,
    scenario: currentRow.label,
    writeMsChangePct: latencyChangePct(baselineRow.writeMs, currentRow.writeMs),
    writeSpeedup: ratio(currentRow.writesPerSecond, baselineRow.writesPerSecond),
    writesPerSecondChangePct: throughputChangePct(
      baselineRow.writesPerSecond,
      currentRow.writesPerSecond,
    ),
  }
}

function scenarioKey(label) {
  const normalized = label.toLowerCase()
  if (normalized.includes("upsert()")) {
    return "table upsert single"
  }
  if (normalized.includes("insertmany") || normalized.includes("insert many")) {
    return "table insert many"
  }
  if (normalized.includes("upsertmany") || normalized.includes("upsert many")) {
    return "table upsert many"
  }
  if (normalized.includes("insert()")) {
    return "table insert"
  }
  if (normalized.includes("indexed")) {
    return "table indexed lookup"
  }
  if (normalized.includes("reopen checkpoint")) {
    return "reopen"
  }
  if (normalized.includes("compaction")) {
    return "compaction"
  }
  if (normalized.startsWith("local plaintext")) {
    return "local plaintext"
  }
  if (normalized.startsWith("local encrypted")) {
    return "local encrypted"
  }
  if (normalized.startsWith("github plaintext")) {
    return "github plaintext"
  }
  if (normalized.startsWith("github encrypted")) {
    return "github encrypted"
  }
  return normalized
}

function siteScenarioKey(label) {
  return scenarioKey(label).replaceAll(/\s+/g, "-")
}

function headline(comparisons) {
  const table = comparisons.find((row) => row.key === "table upsert single")
  const raw = comparisons.find((row) => row.key === "local plaintext")
  if (table !== undefined && raw !== undefined) {
    const overhead = ratio(raw.current.writesPerSecond, table.current.writesPerSecond)
    return `Raw SQL is ${formatRatio(overhead)} of table upsert writes/s`
  }
  const localPlaintext = comparisons.find((row) => row.key === "local plaintext")
  if (localPlaintext === undefined) {
    return "Benchmark comparison generated"
  }
  return `Local plaintext writes are ${formatRatio(localPlaintext.writeSpeedup)} of the previous runtime baseline`
}

function latencyChangePct(before, after) {
  if (before <= 0) {
    return null
  }
  return ((before - after) / before) * 100
}

function throughputChangePct(before, after) {
  if (before <= 0) {
    return null
  }
  return ((after - before) / before) * 100
}

function ratio(after, before) {
  if (before <= 0) {
    return null
  }
  return after / before
}

function formatRatio(value) {
  return value === null ? "n/a" : `${fixed(value)}x`
}

function fixed(value) {
  return value.toFixed(2)
}

function parseFiniteNumber(value) {
  const parsed = Number.parseFloat(value.replaceAll(",", ""))
  return Number.isFinite(parsed) ? parsed : undefined
}

function finiteNumber(value, field) {
  const parsed = typeof value === "number" ? value : Number.parseFloat(String(value))
  if (!Number.isFinite(parsed)) {
    throw new Error(`${field} must be a finite number`)
  }
  return parsed
}

function nonEmptyString(value, field) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new Error(`${field} must be a non-empty string`)
  }
  return value
}
