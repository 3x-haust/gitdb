import { access, readdir, readFile, stat } from "node:fs/promises"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import packageJson from "../package.json" with { type: "json" }

const removedRuntimePackages = [
  "@nestjs/common",
  "@nestjs/core",
  "@nestjs/platform-express",
  "@prisma/adapter-pg",
  "@prisma/client",
  "@prisma/client-runtime-utils",
  "@types/express",
  "@types/pg",
  "express",
  "pg",
  "pg-server",
  "prisma",
  "reflect-metadata",
  "rxjs",
] as const

const removedLockfileTerms = [
  "@nestjs/platform-express",
  "@prisma/",
  "@types/express",
  "@types/pg",
  "express@5",
  "pg-protocol",
  "pg-server",
  "pg@8",
  "prisma@",
] as const

const removedPublicTerms = [
  "PostgreSQL",
  "Prisma",
  "createGitDbServer",
  "express-prisma",
  "facade",
  "pg-server",
  "postgres facade",
  "postgresql://",
  "start:facade",
] as const

const publicRoots = [
  "README.md",
  "docs",
  "examples",
  "package.json",
  "pnpm-lock.yaml",
  "scripts",
  "site",
  ".github/workflows",
] as const

const publicTextExtensions = [
  ".css",
  ".html",
  ".js",
  ".json",
  ".md",
  ".mjs",
  ".svg",
  ".yaml",
  ".yml",
] as const

function isMissingPath(error: unknown): boolean {
  return error instanceof Error && "code" in error && error.code === "ENOENT"
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path)
    return true
  } catch (error) {
    if (isMissingPath(error)) {
      return false
    }
    throw error
  }
}

function isPublicTextFile(path: string): boolean {
  return publicTextExtensions.some((extension) => path.endsWith(extension))
}

async function collectPublicFiles(path: string): Promise<readonly string[]> {
  if (!(await exists(path))) {
    return []
  }

  const metadata = await stat(path)
  if (metadata.isFile()) {
    return isPublicTextFile(path) ? [path] : []
  }
  if (!metadata.isDirectory()) {
    return []
  }

  const entries = await readdir(path, { withFileTypes: true })
  const files: string[] = []
  for (const entry of entries) {
    const child = join(path, entry.name)
    if (entry.isDirectory()) {
      files.push(...(await collectPublicFiles(child)))
      continue
    }
    if (entry.isFile() && isPublicTextFile(child)) {
      files.push(child)
    }
  }
  return files
}

function findRemovedTerms(file: string, text: string): readonly string[] {
  const normalizedText = text.toLowerCase()
  return removedPublicTerms
    .filter((term) => normalizedText.includes(term.toLowerCase()))
    .map((term) => `${file} still contains ${term}`)
}

describe("PostgreSQL facade removal", () => {
  it("removes obsolete packages and scripts from package metadata", () => {
    const dependencies = packageJson.dependencies ?? {}
    const devDependencies = packageJson.devDependencies ?? {}
    const scripts = packageJson.scripts ?? {}

    for (const dependency of removedRuntimePackages) {
      expect(dependencies).not.toHaveProperty(dependency)
      expect(devDependencies).not.toHaveProperty(dependency)
    }
    for (const [name, command] of Object.entries(scripts)) {
      expect(name).not.toMatch(/facade|express-prisma/i)
      expect(command).not.toMatch(/facade|prisma|postgres|pg\b/i)
    }
    expect(scripts.example).toBe("corepack pnpm example:api")
    expect(scripts["example:api"]).toBe(
      "corepack pnpm build && node examples/api-plaintext/index.mjs && node examples/api-encrypted/index.mjs",
    )
    expect(scripts["example:api-plaintext"]).toBe(
      "corepack pnpm build && node examples/api-plaintext/index.mjs",
    )
    expect(scripts["example:api-encrypted"]).toBe(
      "corepack pnpm build && node examples/api-encrypted/index.mjs",
    )
    expect(scripts).not.toHaveProperty("example:api-encrypted-reopen")
    expect(scripts).not.toHaveProperty("example:api-local")
    expect(scripts).not.toHaveProperty("example:local-runtime")
  })

  it("removes the old wire-protocol service and generated adapter example files", async () => {
    const removedPaths = [
      "src/protocol",
      "src/http",
      "examples/express-prisma",
      "examples/local-runtime",
      "examples/api-local",
    ]
    const requiredPaths = ["examples/api-plaintext/index.mjs", "examples/api-encrypted/index.mjs"]

    for (const path of removedPaths) {
      await expect(exists(path)).resolves.toBe(false)
    }
    for (const path of requiredPaths) {
      await expect(exists(path)).resolves.toBe(true)
    }
  })

  it("keeps the two live examples on the browser-compatible GitHub store", async () => {
    // Given: the examples are the executable contract for GitHub-as-database usage.
    const plaintext = await readFile("examples/api-plaintext/index.mjs", "utf8")
    const encrypted = await readFile("examples/api-encrypted/index.mjs", "utf8")

    // When/Then: both examples use fetch/Web Crypto stores instead of Node-only Octokit stores.
    expect(plaintext).toContain("../../dist/src/browser.js")
    expect(plaintext).toContain("GitHubFetchPlaintextStore")
    expect(plaintext).not.toMatch(/Octokit|GitHubPlaintextStore|\bfetch\(|githubContentsUrl/)
    expect(encrypted).toContain("../../dist/src/browser.js")
    expect(encrypted).toContain("GitHubFetchEncryptedStore")
    expect(encrypted).toContain("createWebAesGcmCipher")
    expect(encrypted).not.toMatch(
      /Octokit|GitHubEncryptedStore|createAesGcmCipher|\bfetch\(|githubContentsUrl/,
    )
  })

  it("removes stale generated-example paths from tool config", async () => {
    for (const file of ["biome.json", ".gitignore"]) {
      const config = await readFile(file, "utf8")
      expect(config, `${file} still ignores the removed example`).not.toContain(
        "examples/express-prisma",
      )
    }
  })

  it("keeps public docs, site evidence, and lockfile free of facade positioning", async () => {
    const publicFiles = (
      await Promise.all(publicRoots.map((root) => collectPublicFiles(root)))
    ).flat()

    for (const file of publicFiles) {
      const text = await readFile(file, "utf8")
      expect(findRemovedTerms(file, text)).toEqual([])
    }

    const lockfile = await readFile("pnpm-lock.yaml", "utf8")
    for (const term of removedLockfileTerms) {
      expect(lockfile, `pnpm-lock.yaml still contains ${term}`).not.toContain(term)
    }
  })

  it("detects removed facade wording in any new public text file", () => {
    // Given: a future public file can be added outside the historical fixed list.
    const fixturePath = "site/new-public-page.md"
    const fixtureText = "This would reintroduce a PostgreSQL facade claim."

    // When: the facade detector scans that public text.
    const violations = findRemovedTerms(fixturePath, fixtureText)

    // Then: the violation is reported with the file path.
    expect(violations).toEqual([
      `${fixturePath} still contains PostgreSQL`,
      `${fixturePath} still contains facade`,
    ])
  })

  it("exports only the first-party runtime, table API, and storage engine", async () => {
    const index = await readFile("src/index.ts", "utf8")
    expect(index).not.toContain("createGitDbServer")
    expect(index).not.toContain("./protocol/")
    expect(index).toContain("GitDb")
    expect(index).toContain("defineTable")
    expect(index).toContain("GitDbEngine")
  })
})
