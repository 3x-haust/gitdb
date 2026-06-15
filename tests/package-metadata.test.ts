import { readFile } from "node:fs/promises"
import { describe, expect, it } from "vitest"
import packageJson from "../package.json" with { type: "json" }

describe("npm publish metadata", () => {
  it("declares package root exports, types, and public publish config", () => {
    // Given: npm consumers install the built package by its root entrypoint.
    const metadata = packageJson

    // When: publish metadata is inspected before packing.
    const rootExport = metadata.exports["."]
    const browserExport = metadata.exports["./browser"]

    // Then: Node and TypeScript consumers get an explicit package surface.
    expect(metadata.main).toBe("./dist/src/index.js")
    expect(metadata.types).toBe("./dist/src/index.d.ts")
    expect(metadata.homepage).toBe("https://3x-haust.github.io/gitdb/")
    expect(metadata.bin).toEqual({ gitdb: "dist/src/cli/main.js" })
    expect(metadata.files).toEqual(["dist/src", "README.md", "docs", "examples"])
    expect(metadata.publishConfig).toEqual({ access: "public" })
    expect(metadata.repository.url).toBe("git+https://github.com/3x-haust/gitdb.git")
    expect(rootExport).toEqual({
      import: "./dist/src/index.js",
      types: "./dist/src/index.d.ts",
    })
    expect(browserExport).toEqual({
      import: "./dist/src/browser.js",
      types: "./dist/src/browser.d.ts",
    })
  })

  it("declares dry-run publish scripts that do not publish to npm", () => {
    // Given: release validation must be credential-safe.
    const scripts = packageJson.scripts

    // When: publish scripts are inspected.
    const pack = scripts["pack:dry-run"]
    const publish = scripts["publish:dry-run"]

    // Then: both commands validate package contents without publishing.
    expect(pack).toBe("corepack pnpm build && COREPACK_ENABLE_STRICT=0 npm pack --dry-run --json")
    expect(publish).toBe(
      "corepack pnpm build && COREPACK_ENABLE_STRICT=0 npm publish --dry-run --access public",
    )
  })

  it("defines a local CI workflow for the runtime contract", async () => {
    // Given: CI is the first public contract gate before storage-engine changes.
    const workflow = await readFile(".github/workflows/ci.yml", "utf8")

    // When: the workflow is inspected locally.
    const requiredCommands = [
      "corepack pnpm check",
      "corepack pnpm test",
      "corepack pnpm build",
      "GITDB_BENCH_ROWS=25 corepack pnpm benchmark:gate",
      "corepack pnpm pack:dry-run",
    ] as const

    // Then: every gate needed for the baseline rebuild is enforced by CI.
    for (const command of requiredCommands) {
      expect(workflow).toContain(command)
    }
    expect(workflow).toContain("package-manager-cache: false")
    expect(workflow).not.toContain("cache: pnpm")
    expect(workflow).not.toContain("npm publish")
  })

  it("defines a credential-gated release workflow for npm publishing", async () => {
    // Given: npm publishing must use OIDC and must not require npm tokens in CI.
    const workflow = await readFile(".github/workflows/release.yml", "utf8")

    // When: the release workflow is inspected locally.
    const requiredTerms = [
      "workflow_dispatch:",
      "tags:",
      "id-token: write",
      "environment: npm-publish",
      "startsWith(github.ref, 'refs/tags/v')",
      "inputs.publish",
      "corepack pnpm publish:dry-run",
      "COREPACK_ENABLE_STRICT=0 npm publish --access public",
      "package-manager-cache: false",
    ] as const

    // Then: package validation is separate from credential-gated live publishing.
    for (const term of requiredTerms) {
      expect(workflow).toContain(term)
    }
    expect(workflow).not.toContain("NPM_TOKEN")
  })

  it("defines a dedicated benchmark gate command", () => {
    // Given: CI must validate benchmark evidence instead of only running a benchmark.
    const scripts = packageJson.scripts

    // When: the benchmark gate command is inspected.
    const command = scripts["benchmark:gate"]

    // Then: the gate builds first and runs the dedicated validator.
    expect(command).toBe("corepack pnpm build && node scripts/benchmark-gate.mjs")
  })

  it("keeps public API exports documented by the migration guide", async () => {
    // Given: root exports are the stable npm API consumers compile against.
    const index = await readFile("src/index.ts", "utf8")
    const migration = await readFile("docs/MIGRATION.md", "utf8")
    const publicSymbols = [
      "GitDb",
      "openGitDb",
      "defineTable",
      "GitDbTable",
      "GitDbTableIndexDefinition",
      "GitDbInsertResult",
      "GitDbUpsertResult",
      "GitDbEngine",
      "LocalPlaintextStore",
      "LocalEncryptedStore",
      "GitHubPlaintextStore",
      "GitHubEncryptedStore",
      "GitDbStore",
      "GitDbStoreV2",
      "GitDbCommitBatch",
      "GitDbStoreCapabilities",
      "GitDbDurabilityMode",
      "GitDbEngineOptions",
      "SnapshotPolicy",
      "commitBatchThroughStore",
    ] as const

    // When/Then: removing a public symbol requires updating migration documentation too.
    for (const symbol of publicSymbols) {
      expect(index).toContain(symbol)
      expect(migration).toContain(symbol)
    }
  })

  it("documents v1 to v2 storage migration policy", async () => {
    // Given: storage format claims are part of the release contract.
    const migration = await readFile("docs/MIGRATION.md", "utf8")

    // When/Then: the guide states compatibility, migration behavior, and rollback terms.
    expect(migration).toContain("manifest v1")
    expect(migration).toContain("store contract v2")
    expect(migration).toContain("rollback")
  })

  it("keeps the npm package ESM-only and scoped to runtime docs", () => {
    // Given: npm package metadata is the install contract.
    const metadata = packageJson
    const rootExport = metadata.exports["."]
    const browserExport = metadata.exports["./browser"]

    // When/Then: consumers get an ESM package without test/site/evidence payloads.
    expect(metadata.type).toBe("module")
    expect(rootExport).not.toHaveProperty("require")
    expect(browserExport).not.toHaveProperty("require")
    expect(metadata.files).toEqual(["dist/src", "README.md", "docs", "examples"])
    expect(metadata.files).not.toContain("site")
    expect(metadata.files).not.toContain("tests")
    expect(metadata.files).not.toContain("plans")
    expect(metadata.files).not.toContain("evidence")
    expect(metadata.files).not.toContain(".omo")
  })

  it("publishes a browser-safe GitHub database entrypoint", async () => {
    // Given: extensions and serverless web apps need a Node-free import path.
    const browserEntry = await readFile("src/browser.ts", "utf8")

    // When/Then: the entrypoint exposes only GitHub, Web Crypto, and core GitDB APIs.
    expect(browserEntry).toContain("GitHubFetchPlaintextStore")
    expect(browserEntry).toContain("GitHubFetchEncryptedStore")
    expect(browserEntry).toContain("createWebAesGcmCipher")
    expect(browserEntry).not.toMatch(/node:|LocalPlaintextStore|LocalEncryptedStore|Octokit/)
  })
})
