import { mkdir, writeFile } from "node:fs/promises"
import { dirname } from "node:path"
import { performance } from "node:perf_hooks"

export async function time(operation) {
  const startedAt = performance.now()
  await operation()
  return performance.now() - startedAt
}

export function result(label, rowCount, writeMs, joinMs, reopenMs) {
  return {
    joinMs,
    label,
    reopenMs,
    rows: rowCount,
    writesPerSecond: (rowCount / writeMs) * 1000,
    writeMs,
  }
}

export function scenarioKey(label) {
  const normalized = label.toLowerCase()
  if (normalized.includes("compaction")) return "compaction"
  if (normalized.startsWith("orm local plaintext")) return "orm-local-plaintext"
  if (normalized.startsWith("local plaintext")) return "local-plaintext"
  if (normalized.startsWith("local encrypted")) return "local-encrypted"
  if (normalized.startsWith("github plaintext")) return "github-plaintext"
  return normalized.replaceAll(/\s+/g, "-")
}

export function formatMarkdown(items) {
  const lines = [
    "| Scenario | Rows | Write ms | Writes/s | Query ms | Reopen ms |",
    "| --- | ---: | ---: | ---: | ---: | ---: |",
  ]
  for (const item of items) {
    lines.push(
      `| ${item.label} | ${item.rows} | ${fixed(item.writeMs)} | ${fixed(item.writesPerSecond)} | ${fixed(item.joinMs)} | ${fixed(item.reopenMs)} |`,
    )
  }
  return `${lines.join("\n")}\n`
}

export async function writeJson(path, value) {
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, "utf8")
}

export function numberEnv(name, defaultValue) {
  const value = process.env[name]
  if (value === undefined || value.trim().length === 0) {
    return defaultValue
  }
  const parsed = Number.parseInt(value, 10)
  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer`)
  }
  return parsed
}

export function requiredEnv(name) {
  const value = process.env[name]
  if (value === undefined || value.trim().length === 0) {
    throw new Error(`${name} is required`)
  }
  return value
}

function fixed(value) {
  return value.toFixed(2)
}
