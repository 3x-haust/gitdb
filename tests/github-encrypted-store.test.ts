import { beforeEach, describe, expect, it, vi } from "vitest"
import { createAesGcmCipher } from "../src/crypto/aes-gcm.js"
import { GitHubEncryptedStore } from "../src/github/github-encrypted-store.js"
import type { GitHubConfig } from "../src/github/types.js"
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

const key = Buffer.alloc(32, 17).toString("base64url")

describe("GitHubEncryptedStore", () => {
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

  it("reads encrypted manifest and mutation files from GitHub contents", async () => {
    // Given: GitHub returns encrypted payload files.
    const cipher = createAesGcmCipher(key)
    const mutation: PersistedMutation = {
      at: "2026-06-14T00:00:00.000Z",
      sequence: 1,
      sql: "INSERT INTO people VALUES ('p1', 'Lin')",
    }
    const manifest: GitDbManifest = {
      createdAt: mutation.at,
      logSegments: [segmentId("00000000000000000001")],
      sequence: 1,
      updatedAt: mutation.at,
      version: 1,
    }
    octokit.getContent.mockImplementation(async ({ path }: { readonly path: string }) => {
      if (path === "gitdb/v1/manifest.enc") {
        return { data: encodedEncryptedFile(cipher, manifest, "manifest-sha") }
      }
      if (path === "gitdb/v1/log/00000000000000000001.enc") {
        return { data: encodedEncryptedFile(cipher, mutation, "segment-sha") }
      }
      throw new FakeGitHubStatusError(404)
    })
    const store = new GitHubEncryptedStore(config, cipher)

    // When: the store opens remote encrypted state.
    const parsedManifest = await store.readManifest()
    const parsedMutations = await store.readMutations([segmentId("00000000000000000001")])

    // Then: decrypted data matches the durable GitDB state.
    expect(parsedManifest).toEqual(manifest)
    expect(parsedMutations).toEqual([mutation])
  })

  it("reads encrypted v2 manifest metadata from GitHub contents", async () => {
    // Given: GitHub returns an encrypted v2 manifest payload.
    const cipher = createAesGcmCipher(key)
    const manifest: GitDbManifest = {
      createdAt: "2026-06-14T00:00:00.000Z",
      logSegments: [],
      metadata: { migratedFrom: 1, storageEngine: "gitdb" },
      sequence: 0,
      updatedAt: "2026-06-14T00:00:00.000Z",
      version: 2,
    }
    octokit.getContent.mockImplementation(async ({ path }: { readonly path: string }) => {
      if (path === "gitdb/v1/manifest.enc") {
        return { data: encodedEncryptedFile(cipher, manifest, "manifest-sha") }
      }
      throw new FakeGitHubStatusError(404)
    })
    const store = new GitHubEncryptedStore(config, cipher)

    // When: the encrypted store reads the manifest.
    const parsedManifest = await store.readManifest()

    // Then: v2 metadata survives the encrypted boundary.
    expect(parsedManifest).toEqual(manifest)
  })

  it("writes encrypted contents without exposing table names or SQL text", async () => {
    // Given: GitHub has a branch that can accept an encrypted tree commit.
    const cipher = createAesGcmCipher(key)
    const store = new GitHubEncryptedStore(config, cipher)

    // When: a mutation is appended to GitHub.
    const segment = await store.appendMutation({
      at: "2026-06-14T00:00:00.000Z",
      sequence: 1,
      sql: "CREATE TABLE people (id STRING)",
    })

    // Then: the GitHub tree entry content is an encrypted sealed string.
    const entry = treeEntries()[0]
    expect(segment).toBe("00000000000000000001")
    expect(entry?.path).toBe("gitdb/v1/log/00000000000000000001.enc")
    expect(entry?.content).not.toContain("CREATE TABLE")
    expect(entry?.content).not.toContain("people")
    expect(octokit.createOrUpdateFileContents).not.toHaveBeenCalled()
  })
})

class FakeGitHubStatusError extends Error {
  constructor(readonly status: number) {
    super(`GitHub status ${status}`)
  }
}

function encodedEncryptedFile(
  cipher: ReturnType<typeof createAesGcmCipher>,
  value: unknown,
  sha: string,
): { readonly content: string; readonly sha: string } {
  const sealed = cipher.seal(Buffer.from(JSON.stringify(value), "utf8"))
  return {
    content: Buffer.from(sealed, "utf8").toString("base64"),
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
