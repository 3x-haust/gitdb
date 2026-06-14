import { beforeEach, describe, expect, it, vi } from "vitest"
import { GitHubPlaintextStore } from "../src/github/github-plaintext-store.js"
import type { GitHubConfig } from "../src/github/types.js"

const octokit = vi.hoisted(() => ({
  createOrUpdateFileContents: vi.fn(),
  getContent: vi.fn(),
}))

vi.mock("@octokit/rest", () => ({
  Octokit: vi.fn(function MockOctokit() {
    return {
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
    octokit.createOrUpdateFileContents.mockReset()
    octokit.getContent.mockReset()
  })

  it("retries contents writes after a GitHub conflict", async () => {
    // Given: GitHub reports a stale SHA conflict on the first write attempt.
    octokit.getContent.mockResolvedValue({ data: { content: "", sha: "old-sha" } })
    octokit.createOrUpdateFileContents
      .mockRejectedValueOnce(new FakeGitHubStatusError(409))
      .mockResolvedValueOnce({ data: {} })
    const store = new GitHubPlaintextStore(config)

    // When: a mutation segment is appended.
    const segment = await store.appendMutation({
      at: "2026-06-14T00:00:00.000Z",
      sequence: 1,
      sql: "INSERT INTO people VALUES ('p1', 'Lin')",
    })

    // Then: the store refetches and retries instead of surfacing the conflict.
    expect(segment).toBe("00000000000000000001")
    expect(octokit.getContent).toHaveBeenCalledTimes(2)
    expect(octokit.createOrUpdateFileContents).toHaveBeenCalledTimes(2)
  })

  it("fails with a storage error after repeated GitHub conflicts", async () => {
    // Given: GitHub keeps rejecting every contents write with conflict.
    octokit.getContent.mockResolvedValue({ data: { content: "", sha: "old-sha" } })
    octokit.createOrUpdateFileContents.mockRejectedValue(new FakeGitHubStatusError(409))
    const store = new GitHubPlaintextStore(config)

    // When/Then: the bounded retry loop reports a GitDB storage error.
    await expect(
      store.appendMutation({
        at: "2026-06-14T00:00:00.000Z",
        sequence: 1,
        sql: "INSERT INTO people VALUES ('p1', 'Lin')",
      }),
    ).rejects.toThrow("GitHub write conflict did not settle")
    expect(octokit.createOrUpdateFileContents).toHaveBeenCalledTimes(5)
  })
})

class FakeGitHubStatusError extends Error {
  constructor(readonly status: number) {
    super(`GitHub status ${status}`)
  }
}
