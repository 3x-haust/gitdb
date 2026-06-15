import { spawn } from "node:child_process"
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import packageJson from "../package.json" with { type: "json" }

type ProcessResult = {
  readonly code: number
  readonly stderr: string
  readonly stdout: string
}

describe("benchmark evaluator", () => {
  it("defines a benchmark evaluator script for JSON evidence output", () => {
    // Given: package metadata is the user-facing command surface.
    const scripts = packageJson.scripts

    // When: the evaluator command is inspected.
    const command = scripts["benchmark:evaluate"]

    // Then: it builds first and asks the benchmark runner for JSON output.
    expect(command).toBe("corepack pnpm build && node scripts/benchmark.mjs --json")
  })

  it("supports JSON output and evidence file targets in the benchmark runner", async () => {
    // Given: the benchmark runner is the evaluator used by package scripts.
    const script = await readFile("scripts/benchmark.mjs", "utf8")

    // When: the runner implementation is inspected.
    const hasJsonFlag = script.includes("--json")
    const hasOutputTarget = script.includes("GITDB_BENCH_OUTPUT")

    // Then: evaluator runs can produce machine-readable evidence.
    expect(hasJsonFlag).toBe(true)
    expect(hasOutputTarget).toBe(true)
  })

  it("defines a benchmark comparison command for the website evidence file", () => {
    // Given: the public site should be generated from reproducible benchmark evidence.
    const scripts = packageJson.scripts

    // When: package scripts are inspected.
    const command = scripts["benchmark:compare"]

    // Then: the comparison command writes both machine and Markdown summaries.
    expect(command).toContain("GITDB_BENCH_OUTPUT=.gitdb/bench-current.json")
    expect(command).toContain("scripts/benchmark-compare.mjs")
    expect(command).toContain("--baseline docs/BENCHMARK_BASELINE.json")
    expect(command).toContain("--output site/benchmark.json")
    expect(command).toContain("--markdown site/benchmark.md")

    const githubCommand = scripts["benchmark:compare:github"]
    expect(githubCommand).toContain("benchmark:github")
    expect(githubCommand).toContain("--output site/benchmark.json")
    expect(githubCommand).toContain("--markdown site/benchmark.md")
  })

  it("defines a benchmark gate command", async () => {
    // Given: benchmark evidence must be CI-gated before release claims.
    const scripts = packageJson.scripts

    // When: the package command surface is inspected.
    const command = scripts["benchmark:gate"]
    const gateScript = await readFile("scripts/benchmark-gate.mjs", "utf8")

    // Then: the gate builds first and runs a dedicated validator script.
    expect(command).toBe("corepack pnpm build && node scripts/benchmark-gate.mjs")
    expect(scripts["benchmark:gate:github"]).toContain("--profile github")
    expect(scripts["benchmark:gate:github"]).toContain("--input site/benchmark.json")
    expect(gateScript).toContain("--input")
    expect(gateScript).toContain("missing scenario")
  })

  it("rejects benchmark evidence when required scenarios are missing", async () => {
    // Given: malformed benchmark evidence with no scenario rows.
    const root = await mkdtemp(join(tmpdir(), "gitdb-bench-gate-test-"))
    try {
      const input = join(root, "bad-benchmark.json")
      await writeFile(input, '{"results":[]}\n', "utf8")

      // When: the gate validates the evidence file.
      const result = await runNode(["scripts/benchmark-gate.mjs", "--input", input])

      // Then: the failure names the missing scenario contract.
      expect(result.code).toBe(1)
      expect(`${result.stdout}${result.stderr}`).toContain("missing scenario")
    } finally {
      await rm(root, { force: true, recursive: true })
    }
  })

  it("accepts complete local benchmark evidence with repeat metadata", async () => {
    // Given: a local benchmark result containing every current required scenario.
    const root = await mkdtemp(join(tmpdir(), "gitdb-bench-gate-test-"))
    try {
      const input = join(root, "good-benchmark.json")
      await writeFile(input, `${JSON.stringify(completeBenchmarkEvidence())}\n`, "utf8")

      // When: the gate validates the evidence file.
      const result = await runNode(["scripts/benchmark-gate.mjs", "--input", input])

      // Then: checked scenarios and repeat metadata are reported.
      expect(result.code).toBe(0)
      expect(result.stdout).toContain("repeat count: 3")
      expect(result.stdout).toContain(
        [
          "checked scenarios: local-plaintext",
          "local-encrypted",
          "table-upsert-single",
          "table-insert",
          "table-insert-many",
          "table-upsert-many",
          "table-indexed-lookup",
          "reopen",
          "compaction",
        ].join(", "),
      )
      expect(result.stdout).toContain(
        [
          "checked operations: plaintext-insert-batch",
          "plaintext-select-filter",
          "plaintext-join",
          "plaintext-delete-filter",
          "encrypted-insert-batch",
          "encrypted-select-filter",
          "encrypted-join",
          "encrypted-delete-filter",
        ].join(", "),
      )
    } finally {
      await rm(root, { force: true, recursive: true })
    }
  })

  it("accepts website benchmark evidence with scenarios array", async () => {
    // Given: the public website stores current benchmark rows under scenarios.
    const root = await mkdtemp(join(tmpdir(), "gitdb-bench-gate-test-"))
    try {
      const input = join(root, "site-benchmark.json")
      await writeFile(
        input,
        `${JSON.stringify({
          generatedAt: "2026-06-14T00:00:00.000Z",
          operations: benchmarkOperations(),
          scenarios: [
            benchmarkRow("local plaintext throttled visible snapshots"),
            benchmarkRow("local encrypted mutation log"),
            benchmarkRow("table upsert() single transactions"),
            benchmarkRow("table insert() single transactions"),
            benchmarkRow("table insertMany bulk transaction"),
            benchmarkRow("table upsertMany bulk transaction"),
            benchmarkRow("table indexed equality lookup"),
            benchmarkRow("local plaintext reopen checkpoint"),
            benchmarkRow("local plaintext compaction"),
          ],
        })}\n`,
        "utf8",
      )

      // When: the gate validates website evidence.
      const result = await runNode(["scripts/benchmark-gate.mjs", "--input", input])

      // Then: site evidence can be reused by release checks.
      expect(result.code).toBe(0)
      expect(result.stdout).toContain("repeat count: 1")
    } finally {
      await rm(root, { force: true, recursive: true })
    }
  })
})

function completeBenchmarkEvidence() {
  return {
    metadata: { repeatCount: 3 },
    operations: benchmarkOperations(),
    results: [
      benchmarkRow("local plaintext throttled visible snapshots"),
      benchmarkRow("local encrypted mutation log"),
      benchmarkRow("table upsert() single transactions"),
      benchmarkRow("table insert() single transactions"),
      benchmarkRow("table insertMany bulk transaction"),
      benchmarkRow("table upsertMany bulk transaction"),
      benchmarkRow("table indexed equality lookup"),
      benchmarkRow("local plaintext reopen checkpoint"),
      benchmarkRow("local plaintext compaction"),
    ],
  }
}

function benchmarkOperations() {
  return [
    benchmarkOperation("plaintext-insert-batch", "plaintext", "insert rows in one transaction"),
    benchmarkOperation("plaintext-select-filter", "plaintext", "select one team's rows"),
    benchmarkOperation("plaintext-join", "plaintext", "join people to teams"),
    benchmarkOperation("plaintext-delete-filter", "plaintext", "delete one team's rows"),
    benchmarkOperation("encrypted-insert-batch", "encrypted", "insert rows in one transaction"),
    benchmarkOperation("encrypted-select-filter", "encrypted", "select one team's rows"),
    benchmarkOperation("encrypted-join", "encrypted", "join people to teams"),
    benchmarkOperation("encrypted-delete-filter", "encrypted", "delete one team's rows"),
  ]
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
