import { beforeEach, describe, expect, it, vi } from "vitest"
import { GitHubPlaintextStore } from "../src/github/github-plaintext-store.js"
import type { GitHubConfig } from "../src/github/types.js"

const octokit = vi.hoisted(() => ({
  createCommit: vi.fn(),
  createOrUpdateFileContents: vi.fn(),
  createTree: vi.fn(),
  getCommit: vi.fn(),
  getContent: vi.fn(),
  getRef: vi.fn(),
  updateRef: vi.fn(),
}))

vi.mock("@octokit/rest", () => ({
  Octokit: vi.fn(function MockOctokit() {
    return {
      git: {
        createCommit: octokit.createCommit,
        createTree: octokit.createTree,
        getCommit: octokit.getCommit,
        getRef: octokit.getRef,
        updateRef: octokit.updateRef,
      },
      repos: {
        createOrUpdateFileContents: octokit.createOrUpdateFileContents,
        getContent: octokit.getContent,
      },
    }
  }),
}))

const config = {
  branch: "main",
  owner: "3x-haust",
  prefix: "gitdb/v1",
  repo: "gitdb-example-db",
  token: "redacted-token",
} satisfies GitHubConfig

describe("GitHub write retry behavior", () => {
  beforeEach(() => {
    octokit.createCommit.mockReset()
    octokit.createOrUpdateFileContents.mockReset()
    octokit.createTree.mockReset()
    octokit.getCommit.mockReset()
    octokit.getContent.mockReset()
    octokit.getRef.mockReset()
    octokit.updateRef.mockReset()
    mockGitDatabaseBase()
  })

  it("retries tree commits after a GitHub conflict", async () => {
    // Given: GitHub reports a stale branch ref on the first tree commit.
    octokit.updateRef
      .mockRejectedValueOnce(new FakeGitHubStatusError(409))
      .mockResolvedValueOnce({ data: {} })
    const store = new GitHubPlaintextStore(config)

    // When: a mutation segment is appended.
    const segment = await store.appendMutation({
      at: "2026-06-14T00:00:00.000Z",
      sequence: 1,
      sql: "INSERT INTO people VALUES ('p1', 'Lin')",
    })

    // Then: the store retries from a fresh ref without using Contents API writes.
    expect(segment).toBe("00000000000000000001")
    expect(octokit.getRef).toHaveBeenCalledTimes(2)
    expect(octokit.updateRef).toHaveBeenCalledTimes(2)
    expect(octokit.createOrUpdateFileContents).not.toHaveBeenCalled()
  })

  it("fails with a storage error after repeated GitHub conflicts", async () => {
    // Given: GitHub keeps rejecting every tree commit ref update with conflict.
    octokit.updateRef.mockRejectedValue(new FakeGitHubStatusError(409))
    const store = new GitHubPlaintextStore(config)

    // When/Then: the bounded retry loop reports a GitDB storage error.
    await expect(
      store.appendMutation({
        at: "2026-06-14T00:00:00.000Z",
        sequence: 1,
        sql: "INSERT INTO people VALUES ('p1', 'Lin')",
      }),
    ).rejects.toThrow("GitHub tree commit did not settle")
    expect(octokit.updateRef).toHaveBeenCalledTimes(5)
  })
})

class FakeGitHubStatusError extends Error {
  constructor(readonly status: number) {
    super(`GitHub status ${status}`)
  }
}

function mockGitDatabaseBase(): void {
  octokit.getRef.mockResolvedValue({ data: { object: { sha: "base-commit-sha" } } })
  octokit.getCommit.mockResolvedValue({ data: { tree: { sha: "base-tree-sha" } } })
  octokit.createTree.mockResolvedValue({ data: { sha: "new-tree-sha" } })
  octokit.createCommit.mockResolvedValue({ data: { sha: "new-commit-sha" } })
  octokit.updateRef.mockResolvedValue({ data: {} })
}
