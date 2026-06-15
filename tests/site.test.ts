import { readFile } from "node:fs/promises"
import { describe, expect, it } from "vitest"

type BenchmarkEvidence = {
  readonly comparisons?: readonly unknown[]
  readonly current?: {
    readonly metadata?: unknown
  }
  readonly scenarios: readonly BenchmarkScenario[]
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
        "table-upsert-single",
        "table-insert-many",
        "table-upsert-many",
        "table-indexed-lookup",
        "reopen",
        "compaction",
      ]),
    )
    expect(parsed.scenarios.length).toBeGreaterThanOrEqual(8)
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
    expect(app).toContain("table-indexed-lookup")
    expect(index).toContain('data-language-option="en"')
    expect(index).toContain('data-language-option="ko"')
    expect(index).toContain("GitHub repository as database")
    expect(index).toContain("@3xhaust/gitdb/browser")
    expect(index).toContain("Guarantee matrix")
    expect(index).toContain("Transactions")
    expect(index).toContain("Compaction")
    expect(index).toContain("./assets/runtime-map.svg")
    expect(index).toContain("docs/API.md")
    expect(index).toContain("docs/RELEASE.md")
    expect(content).toContain("GitHub repository as database")
    expect(content).toContain("GitHub 저장소를 데이터베이스로")
    expect(content).toContain("Extension")
    expect(content).toContain("Serverless")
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
    value.scenarios.every(isBenchmarkScenario)
  )
}

function isBenchmarkScenario(value: unknown): value is BenchmarkScenario {
  return (
    typeof value === "object" && value !== null && "key" in value && typeof value.key === "string"
  )
}
