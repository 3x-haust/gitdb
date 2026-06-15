import { describe, expect, it } from "vitest"
import { createStoreFromEnv } from "../src/cli/store-factory.js"
import { parseEnv } from "../src/config/env.js"
import { parseGitHubEnv } from "../src/config/github-env.js"
import { ConfigError } from "../src/errors.js"

describe("GitDB environment parsing", () => {
  it("allows plaintext local mode without an encryption key", () => {
    // Given: a local demo environment disables encrypted storage.
    const env = {
      GITDB_ENCRYPTION: "off",
      GITDB_ROOT: "/tmp/gitdb",
    } satisfies NodeJS.ProcessEnv

    // When: the base GitDB environment is parsed.
    const parsed = parseEnv(env)

    // Then: plaintext mode is accepted and keeps the configured root.
    expect(parsed).toEqual({
      GITDB_ENCRYPTION: "off",
      GITDB_ROOT: "/tmp/gitdb",
    })
  })

  it("requires a key when encrypted mode is enabled", () => {
    // Given: encrypted mode is the default when no override is provided.
    const env = {} satisfies NodeJS.ProcessEnv

    // When/Then: parsing fails before a store can be created with an invalid key.
    expect(() => parseEnv(env)).toThrow(ConfigError)
    expect(() => parseEnv(env)).toThrow("GITDB_KEY is required")
  })

  it("returns null for incomplete GitHub configuration", () => {
    // Given: local-only mode leaves token blank even if owner and repo are present.
    const env = {
      GITDB_GITHUB_OWNER: "3x-haust",
      GITDB_GITHUB_REPO: "gitdb-data",
      GITDB_GITHUB_TOKEN: " ",
    } satisfies NodeJS.ProcessEnv

    // When: GitHub-specific config is parsed.
    const parsed = parseGitHubEnv(env)

    // Then: GitDB stays on the local store path.
    expect(parsed).toBeNull()
  })

  it("applies GitHub branch and prefix defaults when remote config is complete", () => {
    // Given: the minimum GitHub remote environment is present.
    const env = {
      GITDB_GITHUB_OWNER: "3x-haust",
      GITDB_GITHUB_REPO: "gitdb-data",
      GITDB_GITHUB_TOKEN: "token",
    } satisfies NodeJS.ProcessEnv

    // When: GitHub-specific config is parsed.
    const parsed = parseGitHubEnv(env)

    // Then: the durable remote namespace has stable defaults.
    expect(parsed).toEqual({
      branch: "main",
      owner: "3x-haust",
      prefix: "gitdb/v1",
      repo: "gitdb-data",
      token: "token",
    })
  })

  it("selects local plaintext store mode from environment", () => {
    // Given: no GitHub credentials and encryption disabled.
    const env = {
      GITDB_ENCRYPTION: "off",
      GITDB_ROOT: "/tmp/gitdb",
    } satisfies NodeJS.ProcessEnv

    // When: the CLI store factory is evaluated.
    const result = createStoreFromEnv(env)

    // Then: the CLI will use readable local files.
    expect(result.mode).toBe("local-plaintext")
  })
})
