import { beforeEach, describe, expect, it, vi } from "vitest"
import {
  GitHubGitDatabaseClient,
  GitHubGitDatabaseConflictError,
  GitHubGitDatabaseRateLimitError,
  GitHubGitDatabaseTransientError,
} from "../src/github/git-database-client.js"
import type { GitHubConfig } from "../src/github/types.js"

const octokit = vi.hoisted(() => ({
  createCommit: vi.fn(),
  createTree: vi.fn(),
  getCommit: vi.fn(),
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

describe("GitHub Git Database client", () => {
  beforeEach(() => {
    octokit.createCommit.mockReset()
    octokit.createTree.mockReset()
    octokit.getCommit.mockReset()
    octokit.getRef.mockReset()
    octokit.updateRef.mockReset()
  })

  it("updates a branch with one non-force tree commit", async () => {
    // Given: the target branch points to an existing commit and tree.
    octokit.getRef.mockResolvedValue({ data: { object: { sha: "base-commit-sha" } } })
    octokit.getCommit.mockResolvedValue({ data: { tree: { sha: "base-tree-sha" } } })
    octokit.createTree.mockResolvedValue({ data: { sha: "new-tree-sha" } })
    octokit.createCommit.mockResolvedValue({ data: { sha: "new-commit-sha" } })
    octokit.updateRef.mockResolvedValue({ data: {} })
    const client = new GitHubGitDatabaseClient(config)

    // When: GitDB writes one file through a Git Database tree commit.
    const result = await client.commitTree({
      entries: [{ content: "{}", path: "gitdb/v1/manifest.json" }],
      message: "gitdb sync batch",
    })

    // Then: the branch advances with an optimistic non-force ref update.
    expect(result).toEqual({
      baseCommitSha: "base-commit-sha",
      commitSha: "new-commit-sha",
      treeSha: "new-tree-sha",
    })
    expect(octokit.getRef).toHaveBeenCalledWith({
      owner: "3x-haust",
      ref: "heads/main",
      repo: "gitdb-example-db",
    })
    expect(octokit.createTree).toHaveBeenCalledWith({
      base_tree: "base-tree-sha",
      owner: "3x-haust",
      repo: "gitdb-example-db",
      tree: [{ content: "{}", mode: "100644", path: "gitdb/v1/manifest.json", type: "blob" }],
    })
    expect(octokit.createCommit).toHaveBeenCalledWith({
      message: "gitdb sync batch",
      owner: "3x-haust",
      parents: ["base-commit-sha"],
      repo: "gitdb-example-db",
      tree: "new-tree-sha",
    })
    expect(octokit.updateRef).toHaveBeenCalledWith({
      force: false,
      owner: "3x-haust",
      ref: "heads/main",
      repo: "gitdb-example-db",
      sha: "new-commit-sha",
    })
  })

  it("classifies GitHub 409 ref failures as write conflicts", async () => {
    // Given: GitHub rejects the ref update because the branch moved.
    octokit.getRef.mockResolvedValue({ data: { object: { sha: "base-commit-sha" } } })
    octokit.getCommit.mockResolvedValue({ data: { tree: { sha: "base-tree-sha" } } })
    octokit.createTree.mockResolvedValue({ data: { sha: "new-tree-sha" } })
    octokit.createCommit.mockResolvedValue({ data: { sha: "new-commit-sha" } })
    octokit.updateRef.mockRejectedValue(new FakeGitHubStatusError(409))
    const client = new GitHubGitDatabaseClient(config)

    // When/Then: GitDB exposes a typed conflict for retry/replay callers.
    await expect(
      client.commitTree({
        entries: [{ content: "{}", path: "gitdb/v1/manifest.json" }],
        message: "gitdb sync batch",
      }),
    ).rejects.toBeInstanceOf(GitHubGitDatabaseConflictError)
  })

  it("classifies temporary GitHub failures as transient", async () => {
    // Given: GitHub returns a temporary service failure while reading the ref.
    octokit.getRef.mockRejectedValue(new FakeGitHubStatusError(503))
    const client = new GitHubGitDatabaseClient(config)

    // When/Then: GitDB exposes a typed transient error.
    await expect(
      client.commitTree({
        entries: [{ content: "{}", path: "gitdb/v1/manifest.json" }],
        message: "gitdb sync batch",
      }),
    ).rejects.toBeInstanceOf(GitHubGitDatabaseTransientError)
  })

  it("includes retry context for GitHub rate limits", async () => {
    // Given: GitHub says the token is rate limited and provides retry timing.
    octokit.getRef.mockRejectedValue(new FakeGitHubRateLimitError(7))
    const client = new GitHubGitDatabaseClient(config)

    // When: GitDB writes a commit while GitHub is rate limited.
    const result = client.commitTree({
      entries: [{ content: "{}", path: "gitdb/v1/manifest.json" }],
      message: "gitdb sync batch",
    })

    // Then: the typed error preserves retry context for the scheduler.
    await expect(result).rejects.toBeInstanceOf(GitHubGitDatabaseRateLimitError)
    await expect(result).rejects.toMatchObject({ retryAfterSeconds: 7 })
  })
})

class FakeGitHubStatusError extends Error {
  constructor(readonly status: number) {
    super(`GitHub status ${status}`)
  }
}

class FakeGitHubRateLimitError extends Error {
  readonly response: {
    readonly headers: {
      readonly "retry-after": string
      readonly "x-ratelimit-remaining": string
    }
  }
  readonly status = 403

  constructor(retryAfterSeconds: number) {
    super("GitHub rate limit")
    this.response = {
      headers: {
        "retry-after": retryAfterSeconds.toString(),
        "x-ratelimit-remaining": "0",
      },
    }
  }
}
