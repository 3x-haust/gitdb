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

describe("GitHubPlaintextStore", () => {
  beforeEach(() => {
    octokit.createCommit.mockReset()
    octokit.createOrUpdateFileContents.mockReset()
    octokit.createTree.mockReset()
    octokit.getCommit.mockReset()
    octokit.getContent.mockReset()
    octokit.getRef.mockReset()
    octokit.updateRef.mockReset()
    mockResolvedGitPath()
  })

  it("reads visible snapshot checkpoint metadata", async () => {
    // Given: GitHub stores a visible table snapshot with checkpoint metadata.
    octokit.getContent.mockImplementation(async ({ path }: { readonly path: string }) => {
      const content = githubContentFor(path)
      if (content === null) {
        throw new FakeGitHubStatusError(404)
      }
      return { data: content }
    })
    const store = new GitHubPlaintextStore(config)

    // When: the visible snapshot is read.
    const snapshot = await store.readVisibleSnapshot()

    // Then: the checkpoint sequence is preserved for manifest freshness checks.
    expect(snapshot).toEqual({
      sequence: 7,
      tables: [
        {
          columns: ["id", "name"],
          name: "people",
          rows: [{ id: "p1", name: "Lin" }],
        },
      ],
    })
  })

  it("writes visible snapshot checkpoint metadata", async () => {
    // Given: GitHub has a branch that can accept a snapshot tree commit.
    const store = new GitHubPlaintextStore(config)

    // When: a checkpointed visible snapshot is written.
    await store.writeVisibleSnapshot({
      sequence: 9,
      tables: [
        {
          columns: ["id", "name"],
          name: "people",
          rows: [{ id: "p1", name: "Lin" }],
        },
      ],
    })

    // Then: GitHub receives snapshot metadata with table dashboard files in one tree.
    const entries = treeEntries()
    expect(entries.map((entry) => entry.path)).toEqual([
      "gitdb/v1/people/schema.json",
      "gitdb/v1/people/pages/000000.json",
      "gitdb/v1/people/pages.json",
      "gitdb/v1/people/indexes.json",
      "gitdb/v1/snapshot.json",
    ])
    expect(JSON.parse(entries[4]?.content ?? "null")).toEqual({ sequence: 9 })
    expect(octokit.createOrUpdateFileContents).not.toHaveBeenCalled()
  })
})

class FakeGitHubStatusError extends Error {
  constructor(readonly status: number) {
    super(`GitHub status ${status}`)
  }
}

function githubContentFor(path: string): unknown {
  switch (path) {
    case "gitdb/v1":
      return [
        { name: "log", type: "dir" },
        { name: "people", type: "dir" },
      ]
    case "gitdb/v1/snapshot.json":
      return encodedFile({ sequence: 7 }, "snapshot-sha")
    case "gitdb/v1/people/schema.json":
      return encodedFile({ columns: ["id", "name"], name: "people" }, "schema-sha")
    case "gitdb/v1/people/data.json":
      return encodedFile([{ id: "p1", name: "Lin" }], "data-sha")
    default:
      return null
  }
}

function encodedFile(
  value: unknown,
  sha: string,
): { readonly content: string; readonly sha: string } {
  return {
    content: Buffer.from(JSON.stringify(value), "utf8").toString("base64"),
    sha,
  }
}

function mockResolvedGitPath(): void {
  octokit.getRef.mockResolvedValue({ data: { object: { sha: "base-commit-sha" } } })
  octokit.getCommit.mockResolvedValue({ data: { tree: { sha: "base-tree-sha" } } })
  octokit.createTree.mockResolvedValue({ data: { sha: "new-tree-sha" } })
  octokit.createCommit.mockResolvedValue({ data: { sha: "new-commit-sha" } })
  octokit.updateRef.mockResolvedValue({ data: {} })
}

function treeEntries(): readonly { readonly content: string; readonly path: string }[] {
  const request = octokit.createTree.mock.calls[0]?.[0]
  if (request === undefined || !Array.isArray(request.tree)) {
    throw new TypeError("expected createTree request with tree entries")
  }
  return request.tree.map((entry: { readonly content: string; readonly path: string }) => ({
    content: entry.content,
    path: entry.path,
  }))
}
