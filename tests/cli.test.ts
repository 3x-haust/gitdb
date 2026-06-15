import { Buffer } from "node:buffer"
import { execFile } from "node:child_process"
import { mkdir, mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { promisify } from "node:util"
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest"
import { generateKey } from "../src/cli/keygen.js"

const execFileAsync = promisify(execFile)
let cliBuildRoot = ""
let cliPath = ""

type CliResult = {
  readonly code: number
  readonly stderr: string
  readonly stdout: string
}

describe("GitDB CLI contract", () => {
  const roots: string[] = []

  beforeAll(async () => {
    const cacheRoot = join(process.cwd(), "node_modules", ".cache")
    await mkdir(cacheRoot, { recursive: true })
    cliBuildRoot = await mkdtemp(join(cacheRoot, "gitdb-cli-dist-"))
    await execFileAsync("corepack", [
      "pnpm",
      "exec",
      "tsc",
      "-p",
      "tsconfig.json",
      "--outDir",
      cliBuildRoot,
      "--tsBuildInfoFile",
      join(cliBuildRoot, "tsconfig.tsbuildinfo"),
    ])
    cliPath = join(cliBuildRoot, "src", "cli", "main.js")
  }, 30_000)

  afterAll(async () => {
    if (cliBuildRoot.length > 0) {
      await rm(cliBuildRoot, { force: true, recursive: true })
    }
  })

  afterEach(async () => {
    // Given: CLI tests create isolated local store roots.
    const pending = roots.splice(0, roots.length)

    // When: each test completes.
    await Promise.all(pending.map((root) => rm(root, { force: true, recursive: true })))

    // Then: no CLI state leaks into the next scenario.
    expect(roots).toHaveLength(0)
  })

  it("generates base64url 32-byte encryption keys", () => {
    // Given: users need a key suitable for AES-GCM storage.
    const key = generateKey()

    // When: the key is decoded from the CLI-facing base64url representation.
    const bytes = Buffer.from(key, "base64url")

    // Then: the key has exactly the required entropy size.
    expect(bytes).toHaveLength(32)
    expect(key).toMatch(/^[A-Za-z0-9_-]+$/)
  })

  it("runs built keygen check and query commands", async () => {
    // Given: a built package binary and an isolated plaintext local root.
    const root = await mkdtemp(join(tmpdir(), "gitdb-cli-built-"))
    roots.push(root)
    const env = { GITDB_ENCRYPTION: "off", GITDB_ROOT: root }

    // When: users run the installed-style CLI commands.
    const keygen = await runBuiltCli(["keygen"], env)
    const create = await runBuiltCli(["query", "CREATE TABLE people (id STRING, name STRING)"], env)
    const insert = await runBuiltCli(["query", "INSERT INTO people VALUES ('p1', 'Lin')"], env)
    const select = await runBuiltCli(["query", "SELECT * FROM people"], env)
    const check = await runBuiltCli(["check"], env)

    // Then: commands exit cleanly and persisted query results are readable JSON.
    expect(keygen.code).toBe(0)
    expect(Buffer.from(keygen.stdout.trim(), "base64url")).toHaveLength(32)
    expect(create.code).toBe(0)
    expect(insert.code).toBe(0)
    expect(JSON.parse(select.stdout)).toMatchObject({
      rows: [{ id: "p1", name: "Lin" }],
    })
    expect(JSON.parse(check.stdout)).toMatchObject({
      mode: "local-plaintext",
      status: "ok",
    })
  }, 15_000)

  it("prints human-readable CLI errors with non-zero exit status", async () => {
    // Given: encrypted mode is requested without the required key.
    const root = await mkdtemp(join(tmpdir(), "gitdb-cli-missing-key-"))
    roots.push(root)

    // When: the built CLI tries to open the configured store.
    const result = await runBuiltCli(["check"], {
      GITDB_ENCRYPTION: "on",
      GITDB_ROOT: root,
    })

    // Then: the process fails clearly without dumping a stack trace.
    expect(result.code).toBe(1)
    expect(result.stderr).toContain("ConfigError: GITDB_KEY is required")
    expect(result.stderr).not.toContain("    at ")
  })

  it("exposes keygen query and check commands from the CLI entrypoint", async () => {
    // Given: the published binary points at the CLI entrypoint.
    const source = await readFile("src/cli/main.ts", "utf8")

    // When: the command surface is inspected.
    const commands = ["keygen", "query", "check"] as const

    // Then: the expected first-party runtime commands remain present.
    for (const command of commands) {
      expect(source).toContain(`.command("${command}")`)
    }
    expect(source).toContain("createStoreFromEnv(process.env)")
  })
})

async function runBuiltCli(
  args: readonly string[],
  env: Readonly<Record<string, string>>,
): Promise<CliResult> {
  return await new Promise((resolve) => {
    execFile(
      process.execPath,
      [cliPath, ...args],
      { env: { ...process.env, LOG_LEVEL: "silent", ...env } },
      (error, stdout, stderr) => {
        resolve({
          code: exitCode(error),
          stderr: stderr.toString(),
          stdout: stdout.toString(),
        })
      },
    )
  })
}

function exitCode(error: Error | null): number {
  if (error === null) {
    return 0
  }
  if ("code" in error && typeof error.code === "number") {
    return error.code
  }
  return 1
}
