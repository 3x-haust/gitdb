import { readFile } from "node:fs/promises"
import { describe, expect, it } from "vitest"

type BenchmarkEvidence = {
  readonly current?: {
    readonly metadata?: unknown
  }
  readonly operations: readonly BenchmarkOperation[]
  readonly scenarios: readonly BenchmarkScenario[]
}

type BenchmarkOperation = {
  readonly key: string
}

type BenchmarkScenario = {
  readonly key: string
}

describe("static website", () => {
  it("ships a Korean-first product site with benchmark evidence", async () => {
    // Given: GitHub Pages deploys the static site directory as the product website.
    const [workflow, index, app, styles] = await Promise.all([
      readFile(".github/workflows/pages.yml", "utf8"),
      readFile("site/index.html", "utf8"),
      readFile("site/app.js", "utf8"),
      readFile("site/styles.css", "utf8"),
    ])
    const benchmark: unknown = JSON.parse(await readFile("site/benchmark.json", "utf8"))

    // When: the deploy artifact and benchmark payload are inspected.
    expect(isBenchmarkEvidence(benchmark)).toBe(true)
    if (!isBenchmarkEvidence(benchmark)) {
      throw new Error("invalid benchmark evidence")
    }

    // Then: the website has the service positioning, benchmarks, and runtime wiring.
    expect(workflow).toContain("path: site")
    expect(index).toContain('<html lang="ko">')
    expect(index).toContain("GitHub 기반 서버리스 RDB")
    expect(index).toContain("벤치마크")
    expect(index).toContain('id="operation-rows"')
    expect(index).toContain('id="scenario-bars"')
    expect(index).toContain("docs/BENCHMARKS.md")
    expect(app).toContain("./benchmark.json")
    expect(app).toContain("github encrypted-delete-filter")
    expect(app).toContain("table-insert-many")
    expect(styles).toContain(".hero-visual")
    expect(styles).toContain("@media")
    expect(benchmark.current?.metadata).toBeDefined()
    expect(benchmark.scenarios.map((scenario) => scenario.key)).toEqual(
      expect.arrayContaining([
        "local-plaintext",
        "local-encrypted",
        "github-plaintext",
        "github-encrypted",
        "table-insert-many",
        "table-indexed-lookup",
      ]),
    )
    expect(benchmark.operations.map((operation) => operation.key)).toEqual(
      expect.arrayContaining([
        "plaintext-insert-batch",
        "plaintext-select-filter",
        "github plaintext-insert-batch",
        "github encrypted-delete-filter",
      ]),
    )
  })
})

function isBenchmarkEvidence(value: unknown): value is BenchmarkEvidence {
  return (
    typeof value === "object" &&
    value !== null &&
    "scenarios" in value &&
    Array.isArray(value.scenarios) &&
    value.scenarios.every(isBenchmarkScenario) &&
    "operations" in value &&
    Array.isArray(value.operations) &&
    value.operations.every(isBenchmarkOperation)
  )
}

function isBenchmarkScenario(value: unknown): value is BenchmarkScenario {
  return (
    typeof value === "object" && value !== null && "key" in value && typeof value.key === "string"
  )
}

function isBenchmarkOperation(value: unknown): value is BenchmarkOperation {
  return (
    typeof value === "object" && value !== null && "key" in value && typeof value.key === "string"
  )
}
