import { beforeEach, describe, expect, it, vi } from "vitest"
import { z } from "zod"
import { createAesGcmCipher } from "../src/crypto/aes-gcm.js"
import { GitHubEncryptedStore } from "../src/github/github-encrypted-store.js"
import { GitHubPlaintextStore } from "../src/github/github-plaintext-store.js"
import type { GitHubConfig } from "../src/github/types.js"
import type { GitDbCommitBatch } from "../src/storage/store.js"
import type { GitDbManifest, PersistedMutation } from "../src/types.js"
import { segmentId } from "../src/types.js"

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

const TreeCreateRequestSchema = z.object({
  tree: z.array(
    z.object({
      content: z.string(),
      path: z.string(),
    }),
  ),
})

const createTable: PersistedMutation = {
  at: "2026-06-14T00:00:00.000Z",
  sequence: 1,
  sql: "CREATE TABLE people (id STRING, name STRING)",
}

const insertRow: PersistedMutation = {
  at: "2026-06-14T00:00:01.000Z",
  sequence: 2,
  sql: "INSERT INTO people VALUES ('p1', 'Lin')",
}

const manifest: GitDbManifest = {
  createdAt: createTable.at,
  logSegments: [segmentId("00000000000000000001"), segmentId("00000000000000000002")],
  sequence: 2,
  updatedAt: insertRow.at,
  version: 1,
}

describe("GitHub tree commit stores", () => {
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

  it("commits manifest log and snapshot files in one tree commit", async () => {
    // Given: a plaintext GitHub store receives a two-mutation engine batch.
    const store = new GitHubPlaintextStore(config)

    // When: the store commits the durable batch.
    const result = await store.commitBatch(batch())

    // Then: GitHub receives one tree commit containing the manifest and log files.
    expect(result).toEqual({
      manifest,
      segments: manifest.logSegments,
    })
    expect(octokit.createOrUpdateFileContents).not.toHaveBeenCalled()
    expect(octokit.createTree).toHaveBeenCalledTimes(1)
    expect(treePaths()).toEqual([
      "gitdb/v1/log/00000000000000000001.json",
      "gitdb/v1/log/00000000000000000002.json",
      "gitdb/v1/manifest.json",
    ])
    expect(octokit.updateRef).toHaveBeenCalledWith({
      force: false,
      owner: "3x-haust",
      ref: "heads/main",
      repo: "gitdb-example-db",
      sha: "new-commit-sha",
    })
  })

  it("retries branch conflicts with a fresh base ref and without force", async () => {
    // Given: GitHub rejects the first branch update because the branch moved.
    octokit.updateRef
      .mockRejectedValueOnce(new FakeGitHubStatusError(409))
      .mockResolvedValueOnce({ data: {} })
    const store = new GitHubPlaintextStore(config)

    // When: the store commits the durable batch.
    await store.commitBatch(batch())

    // Then: the retry rereads the base ref and still uses non-force updates.
    expect(octokit.getRef).toHaveBeenCalledTimes(2)
    expect(octokit.createTree).toHaveBeenCalledTimes(2)
    expect(octokit.updateRef.mock.calls.map(([request]) => request.force)).toEqual([false, false])
  })

  it("writes encrypted batches without exposing SQL text", async () => {
    // Given: an encrypted GitHub store receives SQL mutations.
    const store = new GitHubEncryptedStore(
      config,
      createAesGcmCipher(Buffer.alloc(32, 31).toString("base64url")),
    )

    // When: the encrypted store commits the durable batch.
    const result = await store.commitBatch(batch())

    // Then: tree entries use encrypted files and opaque sealed content.
    expect(result.segments).toEqual(manifest.logSegments)
    expect(treePaths()).toEqual([
      "gitdb/v1/log/00000000000000000001.enc",
      "gitdb/v1/log/00000000000000000002.enc",
      "gitdb/v1/manifest.enc",
    ])
    for (const content of treeContents()) {
      expect(content).not.toContain("CREATE TABLE")
      expect(content).not.toContain("INSERT INTO")
      expect(content).not.toContain("people")
    }
  })

  it("allows the initial encrypted compare-and-swap while GitHub contents catches up", async () => {
    // Given: the manifest was just bootstrapped, but GitHub Contents still returns 404.
    octokit.getContent.mockRejectedValue(new FakeGitHubStatusError(404))
    const store = new GitHubEncryptedStore(
      config,
      createAesGcmCipher(Buffer.alloc(32, 31).toString("base64url")),
    )

    // When: the first durable batch checks the initial sequence.
    const result = await store.commitBatch({
      ...batch(),
      compareAndSwap: { expectedSequence: 0 },
    })

    // Then: the missing manifest is treated as the empty initial sequence.
    expect(result.segments).toEqual(manifest.logSegments)
    expect(octokit.createTree).toHaveBeenCalledTimes(1)
  })

  it("rejects stale manifest compare-and-swap before creating a tree", async () => {
    // Given: the remote manifest has advanced beyond the caller's expected sequence.
    octokit.getContent.mockResolvedValue({
      data: encodedFile({ ...manifest, sequence: 3 }, "manifest-sha"),
    })
    const store = new GitHubPlaintextStore(config)

    // When/Then: the stale batch is rejected before a remote commit is created.
    await expect(
      store.commitBatch({
        ...batch(),
        compareAndSwap: { expectedSequence: 2 },
      }),
    ).rejects.toThrow("manifest compare-and-swap failed")
    expect(octokit.createTree).not.toHaveBeenCalled()
  })
})

function batch(): GitDbCommitBatch {
  return {
    manifest,
    mutations: [createTable, insertRow],
  }
}

function mockGitDatabaseBase(): void {
  octokit.getRef.mockResolvedValue({ data: { object: { sha: "base-commit-sha" } } })
  octokit.getCommit.mockResolvedValue({ data: { tree: { sha: "base-tree-sha" } } })
  octokit.createTree.mockResolvedValue({ data: { sha: "new-tree-sha" } })
  octokit.createCommit.mockResolvedValue({ data: { sha: "new-commit-sha" } })
  octokit.updateRef.mockResolvedValue({ data: {} })
}

function treePaths(): readonly string[] {
  return firstTreeRequest().tree.map((entry) => entry.path)
}

function treeContents(): readonly string[] {
  return firstTreeRequest().tree.map((entry) => entry.content)
}

function firstTreeRequest(): z.infer<typeof TreeCreateRequestSchema> {
  const request: unknown = octokit.createTree.mock.calls[0]?.[0]
  return TreeCreateRequestSchema.parse(request)
}

class FakeGitHubStatusError extends Error {
  constructor(readonly status: number) {
    super(`GitHub status ${status}`)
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
