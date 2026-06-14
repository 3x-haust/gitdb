import { beforeEach, describe, expect, it, vi } from "vitest"
import { createAesGcmCipher } from "../src/crypto/aes-gcm.js"
import { GitHubEncryptedStore } from "../src/github/github-encrypted-store.js"
import type { GitHubConfig } from "../src/github/types.js"
import type { GitDbManifest, PersistedMutation } from "../src/types.js"
import { segmentId } from "../src/types.js"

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

const key = Buffer.alloc(32, 17).toString("base64url")

describe("GitHubEncryptedStore", () => {
  beforeEach(() => {
    octokit.createOrUpdateFileContents.mockReset()
    octokit.getContent.mockReset()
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
    // Given: GitHub has no existing encrypted segment.
    const cipher = createAesGcmCipher(key)
    octokit.getContent.mockRejectedValue(new FakeGitHubStatusError(404))
    octokit.createOrUpdateFileContents.mockResolvedValue({ data: {} })
    const store = new GitHubEncryptedStore(config, cipher)

    // When: a mutation is appended to GitHub.
    const segment = await store.appendMutation({
      at: "2026-06-14T00:00:00.000Z",
      sequence: 1,
      sql: "CREATE TABLE people (id STRING)",
    })

    // Then: the GitHub file content is an encrypted sealed string.
    const request = octokit.createOrUpdateFileContents.mock.calls[0]?.[0]
    const payload = decodeBase64Content(request?.content)
    expect(segment).toBe("00000000000000000001")
    expect(request?.path).toBe("gitdb/v1/log/00000000000000000001.enc")
    expect(payload).not.toContain("CREATE TABLE")
    expect(payload).not.toContain("people")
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

function decodeBase64Content(content: unknown): string {
  if (typeof content !== "string") {
    throw new TypeError("expected GitHub content to be a string")
  }
  return Buffer.from(content, "base64").toString("utf8")
}
