import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { describe, expect, it } from "vitest"
import { z } from "zod"

const execFileAsync = promisify(execFile)

const ProbeSchema = z.object({
  comparisonCount: z.number(),
  headline: z.string(),
  metadataRepeatCount: z.number(),
  markdownIncludesOrm: z.boolean(),
  runtimeIncludesNode: z.boolean(),
  scenarioKeys: z.array(z.string()),
})

describe("benchmark report parser", () => {
  it("builds comparison evidence from Markdown baseline and JSON current results", async () => {
    // Given: documented baseline rows and current JSON benchmark output.
    const probe = await runBenchmarkReportProbe()

    // When/Then: comparable scenarios become site-ready evidence.
    expect(probe).toEqual({
      comparisonCount: 3,
      headline: "Raw engine is 3.00x of ORM writes/s (save() transaction overhead)",
      metadataRepeatCount: 2,
      markdownIncludesOrm: true,
      runtimeIncludesNode: true,
      scenarioKeys: ["local-plaintext", "local-encrypted", "orm-save-single"],
    })
  })

  it("rejects benchmark JSON without a results array", async () => {
    // Given: malformed benchmark evidence.
    const code = [
      "import { parseBenchmarkOutput } from './scripts/benchmark-report.mjs'",
      'try { parseBenchmarkOutput(\'{"results":"bad"}\') }',
      "catch (error) { console.log(error instanceof Error ? error.message : String(error)) }",
    ].join("\n")

    // When: the parser runs in Node against the real report module.
    const { stdout } = await execFileAsync(process.execPath, ["--input-type=module", "-e", code])

    // Then: the schema error is explicit enough for CI gate diagnostics.
    expect(stdout.trim()).toBe("benchmark JSON must be an array or contain a results array")
  })
})

async function runBenchmarkReportProbe(): Promise<z.infer<typeof ProbeSchema>> {
  const code = `
    import {
      buildBenchmarkEvidence,
      formatComparisonMarkdown,
      parseBenchmarkEvidence,
      parseBenchmarkOutput,
    } from './scripts/benchmark-report.mjs'

    const baseline = parseBenchmarkOutput(\`
| Scenario | Rows | Write ms | Writes/s | Join ms | Reopen ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| local plaintext throttled visible snapshots | 250 | 100 | 2500 | 5 | 20 |
| local encrypted mutation log | 250 | 50 | 5000 | 4 | 10 |
| orm save() single transactions | 250 | 300 | 833.33 | 8 | 30 |
\`)
    const current = parseBenchmarkEvidence(JSON.stringify({
      metadata: {
        arch: 'arm64',
        node: 'v-test',
        platform: 'darwin',
        repeatCount: 2,
        warmupCount: 1,
      },
      results: [
        {
          joinMs: 4,
          label: 'local plaintext throttled visible snapshots',
          reopenMs: 16,
          rows: 250,
          writeMs: 90,
          writesPerSecond: 3000,
        },
        {
          joinMs: 3,
          label: 'local encrypted mutation log',
          reopenMs: 9,
          rows: 250,
          writeMs: 45,
          writesPerSecond: 5500,
        },
        {
          joinMs: 7,
          label: 'orm save() single transactions',
          reopenMs: 28,
          rows: 250,
          writeMs: 270,
          writesPerSecond: 1000,
        },
      ],
    }))
    const evidence = buildBenchmarkEvidence({
      baseline,
      baselineLabel: 'previous',
      baselineSource: 'docs/BENCHMARKS.md',
      current: current.results,
      currentLabel: 'current',
      currentMetadata: current.metadata,
      currentSource: '.gitdb/bench-current.json',
    })
    const markdown = formatComparisonMarkdown(evidence)
    console.log(JSON.stringify({
      comparisonCount: evidence.comparisons.length,
      headline: evidence.headline,
      metadataRepeatCount: evidence.current.metadata.repeatCount,
      markdownIncludesOrm: markdown.includes('orm save() single transactions'),
      runtimeIncludesNode: markdown.includes('Runtime: v-test on darwin/arm64; repeat=2, warmup=1'),
      scenarioKeys: evidence.scenarios.map((scenario) => scenario.key),
    }))
  `
  const { stdout } = await execFileAsync(process.execPath, ["--input-type=module", "-e", code])
  return ProbeSchema.parse(JSON.parse(stdout))
}
