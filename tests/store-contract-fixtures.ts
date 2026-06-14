import { mkdtemp } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createAesGcmCipher } from "../src/crypto/aes-gcm.js"
import { GitHubEncryptedStore } from "../src/github/github-encrypted-store.js"
import { GitHubPlaintextStore } from "../src/github/github-plaintext-store.js"
import type { GitHubConfig } from "../src/github/types.js"
import {
  type GitDbCommitBatch,
  type GitDbLock,
  type GitDbLockInput,
  type GitDbStore,
  type GitDbStoreCapabilities,
  LocalEncryptedStore,
  LocalPlaintextStore,
} from "../src/index.js"
import { segmentId } from "../src/types.js"
import type { GitDbManifest, PersistedMutation, SegmentId } from "../src/types.js"

const githubConfig = {
  branch: "main",
  owner: "3x-haust",
  prefix: "gitdb/v1",
  repo: "gitdb-example-db",
  token: "redacted-token",
} satisfies GitHubConfig

export const mutationA: PersistedMutation = {
  at: "2026-06-14T00:00:00.000Z",
  sequence: 1,
  sql: "CREATE TABLE people (id STRING, name STRING)",
}

export const mutationB: PersistedMutation = {
  at: "2026-06-14T00:00:01.000Z",
  sequence: 2,
  sql: "INSERT INTO people VALUES ('p1', 'Lin')",
}

export const manifest: GitDbManifest = {
  createdAt: mutationA.at,
  logSegments: [segmentId("00000000000000000001"), segmentId("00000000000000000002")],
  sequence: 2,
  updatedAt: mutationB.at,
  version: 1,
}

type StoreCase = {
  readonly expectedCapabilities: GitDbStoreCapabilities
  readonly name: string
  readonly reopen?: () => GitDbStore
  readonly store: GitDbStore
}

export async function localStoreCases(roots: string[]): Promise<readonly StoreCase[]> {
  const plaintextRoot = await mkdtemp(join(tmpdir(), "gitdb-store-contract-plain-"))
  const encryptedRoot = await mkdtemp(join(tmpdir(), "gitdb-store-contract-enc-"))
  const encryptedKey = Buffer.alloc(32, 19).toString("base64url")
  roots.push(plaintextRoot, encryptedRoot)
  return [
    {
      expectedCapabilities: {
        atomicLocal: true,
        compaction: false,
        encrypted: false,
        locks: true,
        remote: false,
        treeCommits: false,
        visibleSnapshots: true,
      },
      name: "local plaintext",
      reopen: () => new LocalPlaintextStore({ root: plaintextRoot }),
      store: new LocalPlaintextStore({ root: plaintextRoot }),
    },
    {
      expectedCapabilities: {
        atomicLocal: true,
        compaction: false,
        encrypted: true,
        locks: true,
        remote: false,
        treeCommits: false,
        visibleSnapshots: false,
      },
      name: "local encrypted",
      reopen: () =>
        new LocalEncryptedStore({
          cipher: createAesGcmCipher(encryptedKey),
          root: encryptedRoot,
        }),
      store: new LocalEncryptedStore({
        cipher: createAesGcmCipher(encryptedKey),
        root: encryptedRoot,
      }),
    },
  ]
}

export function githubStoreCases(): readonly StoreCase[] {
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

export function commitBatch(): GitDbCommitBatch {
  return {
    manifest,
    mutations: [mutationA, mutationB],
  }
}

export async function acquireLock(
  store: GitDbStore,
  input: GitDbLockInput,
): Promise<GitDbLock> {
  if (store.acquireLock === undefined) {
    throw new Error("store does not expose acquireLock")
  }
  return await store.acquireLock(input)
}

export class RecordingStore implements GitDbStore {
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
