import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createAesGcmCipher } from "../src/crypto/aes-gcm.js"
import { GitHubEncryptedStore } from "../src/github/github-encrypted-store.js"
import { GitHubPlaintextStore } from "../src/github/github-plaintext-store.js"
import type { GitHubConfig } from "../src/github/types.js"
import {
  commitBatchThroughStore,
  type GitDbCommitBatch,
  type GitDbStore,
  type GitDbStoreCapabilities,
  LocalEncryptedStore,
  LocalPlaintextStore,
} from "../src/index.js"
import type { GitDbManifest, PersistedMutation, SegmentId } from "../src/types.js"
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

const githubConfig = {
  branch: "main",
  owner: "3x-haust",
  prefix: "gitdb/v1",
  repo: "gitdb-example-db",
  token: "redacted-token",
} satisfies GitHubConfig

const mutationA: PersistedMutation = {
  at: "2026-06-14T00:00:00.000Z",
  sequence: 1,
  sql: "CREATE TABLE people (id STRING, name STRING)",
}

const mutationB: PersistedMutation = {
  at: "2026-06-14T00:00:01.000Z",
  sequence: 2,
  sql: "INSERT INTO people VALUES ('p1', 'Lin')",
}

const manifest: GitDbManifest = {
  createdAt: mutationA.at,
  logSegments: [segmentId("00000000000000000001"), segmentId("00000000000000000002")],
  sequence: 2,
  updatedAt: mutationB.at,
  version: 1,
}

describe("GitDbStore v2 contract", () => {
  const roots: string[] = []

  beforeEach(() => {
    octokit.createOrUpdateFileContents.mockReset()
    octokit.getContent.mockReset()
  })

  afterEach(async () => {
    // Given: store contract tests allocate local roots.
    const pending = roots.splice(0, roots.length)

    // When: a scenario completes.
    await Promise.all(pending.map((root) => rm(root, { force: true, recursive: true })))

    // Then: no local store state leaks across contract tests.
    expect(roots).toHaveLength(0)
  })

  it("commits a batch atomically through the v2 store contract", async () => {
    // Given: v1 local stores have only appendMutation and writeManifest.
    const stores = await localStoreCases(roots)

    for (const { name, store } of stores) {
      // When: callers use the additive v2 batch adapter.
      const result = await commitBatchThroughStore(store, commitBatch())

      // Then: the batch is durable through the existing v1 read APIs.
      await expect(store.readManifest(), name).resolves.toEqual(manifest)
      await expect(store.readMutations(result.segments), name).resolves.toEqual([
        mutationA,
        mutationB,
      ])
      expect(result).toEqual({
        manifest,
        segments: [segmentId("00000000000000000001"), segmentId("00000000000000000002")],
      })
    }
  })

  it("exposes capabilities for local and GitHub store implementations", async () => {
    // Given: every store advertises what guarantees it currently owns.
    const stores = [...(await localStoreCases(roots)), ...githubStoreCases()]

    // When/Then: capability keys are explicit and conservative.
    for (const { expectedCapabilities, store } of stores) {
      expect(store.capabilities).toEqual(expectedCapabilities)
    }
  })

  it("adapts v1 append and manifest methods without requiring store rewrites", async () => {
    // Given: a legacy store implements only the original v1 methods.
    const store = new RecordingStore()

    // When: a batch commit runs through the compatibility adapter.
    const result = await commitBatchThroughStore(store, commitBatch())

    // Then: mutations are appended before the manifest boundary is advanced.
    expect(result.segments).toEqual([
      segmentId("00000000000000000001"),
      segmentId("00000000000000000002"),
    ])
    expect(store.events).toEqual(["append:1", "append:2", "manifest:2"])
  })
})

type StoreCase = {
  readonly expectedCapabilities: GitDbStoreCapabilities
  readonly name: string
  readonly store: GitDbStore
}

async function localStoreCases(roots: string[]): Promise<readonly StoreCase[]> {
  const plaintextRoot = await mkdtemp(join(tmpdir(), "gitdb-store-contract-plain-"))
  const encryptedRoot = await mkdtemp(join(tmpdir(), "gitdb-store-contract-enc-"))
  roots.push(plaintextRoot, encryptedRoot)
  return [
    {
      expectedCapabilities: {
        atomicLocal: false,
        compaction: false,
        encrypted: false,
        locks: false,
        remote: false,
        treeCommits: false,
        visibleSnapshots: true,
      },
      name: "local plaintext",
      store: new LocalPlaintextStore({ root: plaintextRoot }),
    },
    {
      expectedCapabilities: {
        atomicLocal: false,
        compaction: false,
        encrypted: true,
        locks: false,
        remote: false,
        treeCommits: false,
        visibleSnapshots: false,
      },
      name: "local encrypted",
      store: new LocalEncryptedStore({
        cipher: createAesGcmCipher(Buffer.alloc(32, 19).toString("base64url")),
        root: encryptedRoot,
      }),
    },
  ]
}

function githubStoreCases(): readonly StoreCase[] {
  return [
    {
      expectedCapabilities: {
        atomicLocal: false,
        compaction: false,
        encrypted: false,
        locks: false,
        remote: true,
        treeCommits: false,
        visibleSnapshots: true,
      },
      name: "github plaintext",
      store: new GitHubPlaintextStore(githubConfig),
    },
    {
      expectedCapabilities: {
        atomicLocal: false,
        compaction: false,
        encrypted: true,
        locks: false,
        remote: true,
        treeCommits: false,
        visibleSnapshots: false,
      },
      name: "github encrypted",
      store: new GitHubEncryptedStore(
        githubConfig,
        createAesGcmCipher(Buffer.alloc(32, 23).toString("base64url")),
      ),
    },
  ]
}

function commitBatch(): GitDbCommitBatch {
  return {
    manifest,
    mutations: [mutationA, mutationB],
  }
}

class RecordingStore implements GitDbStore {
  readonly events: string[] = []

  async readManifest(): Promise<GitDbManifest | null> {
    return null
  }

  async writeManifest(nextManifest: GitDbManifest): Promise<void> {
    this.events.push(`manifest:${nextManifest.sequence}`)
  }

  async appendMutation(mutation: PersistedMutation): Promise<SegmentId> {
    this.events.push(`append:${mutation.sequence}`)
    return segmentId(mutation.sequence.toString().padStart(20, "0"))
  }

  async readMutations(): Promise<readonly PersistedMutation[]> {
    return []
  }
}
