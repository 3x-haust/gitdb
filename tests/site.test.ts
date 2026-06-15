import { readFile } from "node:fs/promises"
import { describe, expect, it } from "vitest"

type BenchmarkEvidence = {
  readonly comparisons?: readonly unknown[]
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

describe("website", () => {
  it("publishes benchmark evidence consumed by the static site", async () => {
    const parsed: unknown = JSON.parse(await readFile("site/benchmark.json", "utf8"))

    expect(isBenchmarkEvidence(parsed)).toBe(true)
    if (!isBenchmarkEvidence(parsed)) {
      throw new Error("invalid benchmark evidence")
    }
    expect(parsed.scenarios.map((scenario) => scenario.key)).toEqual(
      expect.arrayContaining([
        "local-plaintext",
        "local-encrypted",
        "github-plaintext",
        "github-encrypted",
        "table-upsert-single",
        "table-insert-many",
        "table-upsert-many",
        "table-indexed-lookup",
        "reopen",
        "compaction",
      ]),
    )
    expect(parsed.scenarios.length).toBeGreaterThanOrEqual(8)
    expect(parsed.operations.map((operation) => operation.key)).toEqual(
      expect.arrayContaining([
        "plaintext-insert-batch",
        "plaintext-select-filter",
        "plaintext-join",
        "plaintext-delete-filter",
        "encrypted-insert-batch",
        "encrypted-select-filter",
        "encrypted-join",
        "encrypted-delete-filter",
        "github plaintext-insert-batch",
        "github plaintext-select-filter",
        "github plaintext-join",
        "github plaintext-delete-filter",
        "github encrypted-insert-batch",
        "github encrypted-select-filter",
        "github encrypted-join",
        "github encrypted-delete-filter",
      ]),
    )
    expect(parsed.current?.metadata).toBeDefined()
  })

  it("deploys the site directory through GitHub Pages", async () => {
    const workflow = await readFile(".github/workflows/pages.yml", "utf8")
    const index = await readFile("site/index.html", "utf8")
    const app = await readFile("site/app.js", "utf8")
    const content = await readFile("site/content.js", "utf8")

    expect(workflow).toContain("path: site")
    expect(app).toContain("./benchmark.json")
    expect(app).toContain("./content.js")
    expect(app).toContain("operation-rows")
    expect(app).toContain("table-indexed-lookup")
    expect(index).toContain('data-language-option="en"')
    expect(index).toContain('data-language-option="ko"')
    expect(index).toContain("Serverless RDB on GitHub")
    expect(index).toContain("Use GitHub as the database, not just file storage.")
    expect(index).toContain("Guarantee matrix")
    expect(index).toContain("Transactions")
    expect(index).toContain("Compaction")
    expect(index).toContain('id="serverless"')
    expect(index).not.toContain("./assets/runtime-map.svg")
    expect(index).not.toContain("@3xhaust/gitdb/browser")
    expect(index).not.toContain("docs/API.md")
    expect(index).toContain("docs/RELEASE.md")
    expect(content).toContain("Serverless RDB on GitHub")
    expect(content).toContain("GitHub 기반 서버리스 RDB")
    expect(content).toContain("GitDB behaves like a small RDB")
    expect(content).toContain("GitDB는 작은 RDB처럼 동작")
    expect(content).toContain("What common database calls cost")
    expect(content).toContain("자주 쓰는 DB 작업")
    expect(content).toContain("plaintext-select-filter")
    expect(content).toContain("encrypted-delete-filter")
    expect(content).toContain("github plaintext-insert-batch")
    expect(content).toContain("github encrypted-delete-filter")
    expect(content).not.toContain("client runtime")
    expect(content).not.toContain("browser entrypoint")
    expect(index).not.toMatch(/PostgreSQL|Prisma|facade|postgresql:\/\//i)
    expect(index).not.toMatch(/audit sync|Audit storage/i)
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
