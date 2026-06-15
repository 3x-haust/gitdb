import { spawn } from "node:child_process"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"

type ProcessResult = {
  readonly code: number
  readonly stderr: string
  readonly stdout: string
}

const LOCAL_SCENARIOS = [
  "local plaintext throttled visible snapshots",
  "local encrypted mutation log",
  "table upsert() single transactions",
  "table insert() single transactions",
  "table insertMany bulk transaction",
  "table upsertMany bulk transaction",
  "table indexed equality lookup",
  "local plaintext reopen checkpoint",
  "local plaintext compaction",
]

const LOCAL_OPERATIONS = [
  ["plaintext-insert-batch", "plaintext", "insert rows in one transaction"],
  ["plaintext-select-filter", "plaintext", "select one team's rows"],
  ["plaintext-join", "plaintext", "join people to teams"],
  ["plaintext-delete-filter", "plaintext", "delete one team's rows"],
  ["encrypted-insert-batch", "encrypted", "insert rows in one transaction"],
  ["encrypted-select-filter", "encrypted", "select one team's rows"],
  ["encrypted-join", "encrypted", "join people to teams"],
  ["encrypted-delete-filter", "encrypted", "delete one team's rows"],
] as const

const GITHUB_OPERATIONS = [
  ["github plaintext-insert-batch", "github plaintext", "insert rows to GitHub"],
  ["github plaintext-select-filter", "github plaintext", "select one team's rows from GitHub"],
  ["github plaintext-join", "github plaintext", "join rows after GitHub read"],
  ["github plaintext-delete-filter", "github plaintext", "delete one team's rows on GitHub"],
  ["github encrypted-insert-batch", "github encrypted", "insert rows to GitHub"],
  ["github encrypted-select-filter", "github encrypted", "select one team's rows from GitHub"],
  ["github encrypted-join", "github encrypted", "join rows after GitHub read"],
  ["github encrypted-delete-filter", "github encrypted", "delete one team's rows on GitHub"],
] as const

describe("GitHub benchmark gate profile", () => {
  it("accepts website evidence with live GitHub scenarios and operations", async () => {
    const root = await mkdtemp(join(tmpdir(), "gitdb-bench-gate-test-"))
    try {
      const input = join(root, "github-benchmark.json")
      await writeFile(input, `${JSON.stringify(githubBenchmarkEvidence())}\n`, "utf8")

      const result = await runNode([
        "scripts/benchmark-gate.mjs",
        "--profile",
        "github",
        "--input",
        input,
      ])

      expect(result.code).toBe(0)
      expect(result.stdout).toContain("profile: github")
      expect(result.stdout).toContain("github-plaintext")
      expect(result.stdout).toContain("github plaintext-insert-batch")
    } finally {
      await rm(root, { force: true, recursive: true })
    }
  })
})

function githubBenchmarkEvidence() {
  return {
    generatedAt: "2026-06-15T00:00:00.000Z",
    operations: [...LOCAL_OPERATIONS, ...GITHUB_OPERATIONS].map(([key, mode, operation]) =>
      benchmarkOperation(key, mode, operation),
    ),
    scenarios: [
      ...LOCAL_SCENARIOS.map(benchmarkRow),
      benchmarkRow("github plaintext tree commits (gitdb/bench/example)"),
      benchmarkRow("github encrypted tree commits (gitdb/bench/example)"),
    ],
  }
}

function benchmarkOperation(key: string, mode: string, operation: string) {
  return {
    key,
    mode,
    operation,
    resultRows: 25,
    rows: 250,
    timeMs: 5,
  }
}

function benchmarkRow(label: string) {
  return {
    joinMs: 5,
    label,
    reopenMs: 20,
    rows: 250,
    writeMs: 100,
    writesPerSecond: 2500,
  }
}

function runNode(args: readonly string[]): Promise<ProcessResult> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args)
    let stdout = ""
    let stderr = ""
    child.stdout.setEncoding("utf8")
    child.stderr.setEncoding("utf8")
    child.stdout.on("data", (chunk: string) => {
      stdout += chunk
    })
    child.stderr.on("data", (chunk: string) => {
      stderr += chunk
    })
    child.on("error", reject)
    child.on("close", (code) => {
      resolve({ code: code ?? -1, stderr, stdout })
    })
  })
}
