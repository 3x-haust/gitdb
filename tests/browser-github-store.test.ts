import { describe, expect, it } from "vitest"
import { z } from "zod"
import {
  createWebAesGcmCipher,
  GitHubFetchEncryptedStore,
  GitHubFetchPlaintextStore,
} from "../src/browser.js"
import type { GitHubConfig } from "../src/github/types.js"
import type { GitDbManifest, PersistedMutation } from "../src/types.js"
import { segmentId } from "../src/types.js"

const TreeBodySchema = z.object({
  tree: z.array(
    z.object({
      content: z.string(),
      path: z.string(),
    }),
  ),
})

const CommitBodySchema = z.object({
  tree: z.string(),
})

const RefBodySchema = z.object({
  force: z.boolean(),
  sha: z.string(),
})

const config = {
  branch: "main",
  owner: "3x-haust",
  prefix: "gitdb/v1",
  repo: "extension-db",
  token: "redacted-token",
} satisfies GitHubConfig

describe("browser GitHub database stores", () => {
  it("writes and reopens plaintext database state using only browser fetch", async () => {
    // Given: a serverless client can reach GitHub REST endpoints but has no Node APIs.
    const api = new FakeGitHubApi()
    const store = new GitHubFetchPlaintextStore(config, { fetch: api.fetch })
    const mutation = mutationAt(1, "CREATE TABLE todos (id STRING, title STRING)")
    const manifest = manifestAt(1, [segmentId("00000000000000000001")])

    // When: GitDB commits state to a missing repository and then reopens it.
    const result = await store.commitBatch({
      compareAndSwap: { expectedSequence: null },
      manifest,
      mutations: [mutation],
    })
    const reopened = new GitHubFetchPlaintextStore(config, { fetch: api.fetch })

    // Then: GitHub is the persisted database and branch updates remain optimistic.
    expect(result).toEqual({ manifest, segments: [segmentId("00000000000000000001")] })
    expect(await reopened.readManifest()).toEqual(manifest)
    expect(await reopened.readMutations([segmentId("00000000000000000001")])).toEqual([mutation])
    expect(api.repositoryCreated()).toBe(true)
    expect(api.nonForceRefUpdates()).toBe(1)
    expect(api.filePaths()).toEqual([
      "gitdb/v1/log/00000000000000000001.json",
      "gitdb/v1/manifest.json",
    ])
  })

  it("keeps encrypted browser store payloads opaque in the GitHub repository", async () => {
    // Given: the browser store uses Web Crypto instead of Node crypto.
    const api = new FakeGitHubApi()
    const cipher = await createWebAesGcmCipher(Buffer.alloc(32, 9).toString("base64url"))
    const store = new GitHubFetchEncryptedStore(config, cipher, { fetch: api.fetch })
    const mutation = mutationAt(1, "INSERT INTO accounts VALUES ('a1', 'Checking')")

    // When: an encrypted mutation is committed to GitHub.
    const segment = await store.appendMutation(mutation)
    const payload = api.fileText("gitdb/v1/log/00000000000000000001.enc")
    const reopened = new GitHubFetchEncryptedStore(config, cipher, { fetch: api.fetch })

    // Then: GitHub stores ciphertext while GitDB can decrypt and replay it.
    expect(segment).toBe("00000000000000000001")
    expect(payload).not.toContain("INSERT INTO")
    expect(payload).not.toContain("accounts")
    expect(await reopened.readMutations([segmentId("00000000000000000001")])).toEqual([mutation])
  })
})

class FakeGitHubApi {
  readonly #files = new Map<string, string>()
  readonly #pendingFiles = new Map<string, string>()
  #repoReady = false
  #created = false
  #nonForceRefUpdates = 0
  #commitIndex = 0

  readonly fetch = async (url: string, init?: RequestInit): Promise<Response> => {
    const requestUrl = new URL(url)
    const path = requestUrl.pathname
    const method = init?.method ?? "GET"

    if (method === "GET" && path === "/user") {
      return jsonResponse(200, { login: config.owner })
    }
    if (method === "POST" && path === "/user/repos") {
      this.#repoReady = true
      this.#created = true
      return jsonResponse(201, { default_branch: "main" })
    }
    if (path === `/repos/${config.owner}/${config.repo}`) {
      return this.#repoReady
        ? jsonResponse(200, { default_branch: "main" })
        : jsonResponse(404, { message: "not found" })
    }
    if (path === `/repos/${config.owner}/${config.repo}/branches/${config.branch}`) {
      return this.#repoReady ? jsonResponse(200, {}) : jsonResponse(404, { message: "not found" })
    }
    if (path.startsWith(`/repos/${config.owner}/${config.repo}/contents/`)) {
      return this.#contentResponse(path)
    }
    if (method === "GET" && path === `/repos/${config.owner}/${config.repo}/git/ref/heads/main`) {
      return this.#repoReady
        ? jsonResponse(200, { object: { sha: "base-commit" } })
        : jsonResponse(404, { message: "not found" })
    }
    if (
      method === "GET" &&
      path === `/repos/${config.owner}/${config.repo}/git/commits/base-commit`
    ) {
      return jsonResponse(200, { tree: { sha: "base-tree" } })
    }
    if (method === "POST" && path === `/repos/${config.owner}/${config.repo}/git/trees`) {
      for (const entry of TreeBodySchema.parse(parseJsonBody(init?.body)).tree) {
        this.#pendingFiles.set(entry.path, entry.content)
      }
      return jsonResponse(201, { sha: "tree-next" })
    }
    if (method === "POST" && path === `/repos/${config.owner}/${config.repo}/git/commits`) {
      CommitBodySchema.parse(parseJsonBody(init?.body))
      this.#commitIndex += 1
      return jsonResponse(201, { sha: `commit-${this.#commitIndex}` })
    }
    if (
      method === "PATCH" &&
      path === `/repos/${config.owner}/${config.repo}/git/refs/heads/main`
    ) {
      const body = RefBodySchema.parse(parseJsonBody(init?.body))
      if (!body.force) {
        this.#nonForceRefUpdates += 1
      }
      for (const [filePath, content] of this.#pendingFiles.entries()) {
        this.#files.set(filePath, content)
      }
      this.#pendingFiles.clear()
      return jsonResponse(200, { object: { sha: body.sha } })
    }
    return jsonResponse(404, { message: `unhandled ${method} ${path}` })
  }

  filePaths(): readonly string[] {
    return [...this.#files.keys()].sort()
  }

  fileText(path: string): string {
    const content = this.#files.get(path)
    if (content === undefined) {
      throw new TypeError(`missing fake GitHub file ${path}`)
    }
    return content
  }

  nonForceRefUpdates(): number {
    return this.#nonForceRefUpdates
  }

  repositoryCreated(): boolean {
    return this.#created
  }

  #contentResponse(path: string): Response {
    const filePath = decodeURIComponent(
      path.slice(`/repos/${config.owner}/${config.repo}/contents/`.length),
    )
    const content = this.#files.get(filePath)
    if (content === undefined) {
      return jsonResponse(404, { message: "not found" })
    }
    return jsonResponse(200, {
      content: Buffer.from(content, "utf8").toString("base64"),
      sha: `${filePath}-sha`,
    })
  }
}

function jsonResponse(status: number, value: unknown): Response {
  return new Response(JSON.stringify(value), {
    headers: { "content-type": "application/json" },
    status,
  })
}

function parseJsonBody(body: RequestInit["body"] | null | undefined): unknown {
  if (typeof body !== "string") {
    throw new TypeError("fake GitHub API expected a JSON string body")
  }
  return JSON.parse(body)
}

function mutationAt(sequence: number, sql: string): PersistedMutation {
  return { at: "2026-06-15T00:00:00.000Z", sequence, sql }
}

function manifestAt(
  sequence: number,
  logSegments: readonly ReturnType<typeof segmentId>[],
): GitDbManifest {
  return {
    createdAt: "2026-06-15T00:00:00.000Z",
    logSegments,
    sequence,
    updatedAt: "2026-06-15T00:00:00.000Z",
    version: 2,
  }
}
