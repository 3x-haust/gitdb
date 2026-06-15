import { rm } from "node:fs/promises"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { commitBatchThroughStore } from "../src/index.js"
import {
  acquireLock,
  commitBatch,
  githubStoreCases,
  localStoreCases,
  manifest,
  mutationA,
  mutationB,
  RecordingStore,
} from "./store-contract-fixtures.js"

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

    for (const { name, reopen, store } of stores) {
      // When: callers use the additive v2 batch adapter.
      const result = await commitBatchThroughStore(store, commitBatch())
      const recovered = reopen?.() ?? store

      // Then: the batch is durable through the existing v1 read APIs.
      await expect(recovered.readManifest(), name).resolves.toEqual(manifest)
      await expect(recovered.readMutations(result.segments), name).resolves.toEqual([
        mutationA,
        mutationB,
      ])
      expect(result).toEqual({
        manifest,
        segments: manifest.logSegments,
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
    expect(result.segments).toEqual(manifest.logSegments)
    expect(store.events).toEqual(["append:1", "append:2", "manifest:2"])
  })

  it("local stores commit, reject stale CAS, and recover stale writer locks", async () => {
    // Given: local v2 stores use native batch, CAS, and lock methods.
    const stores = await localStoreCases(roots)

    for (const { name, reopen, store } of stores) {
      const result = await commitBatchThroughStore(store, {
        ...commitBatch(),
        compareAndSwap: { expectedSequence: null },
      })
      const persistedStore = reopen?.() ?? store

      await expect(persistedStore.readManifest(), name).resolves.toEqual(manifest)
      await expect(persistedStore.readMutations(result.segments), name).resolves.toEqual([
        mutationA,
        mutationB,
      ])

      // When/Then: stale CAS prevents manifest advancement.
      await expect(
        commitBatchThroughStore(store, {
          compareAndSwap: { expectedSequence: 1 },
          manifest: { ...manifest, sequence: 3 },
          mutations: [{ ...mutationB, sequence: 3 }],
        }),
        name,
      ).rejects.toThrow("manifest compare-and-swap failed")

      // When/Then: the writer lock rejects active contenders and recovers stale locks.
      const active = await acquireLock(store, { staleAfterMs: 30_000, timeoutMs: 0 })
      await expect(
        acquireLock(store, { staleAfterMs: 30_000, timeoutMs: 0 }),
        name,
      ).rejects.toThrow("local store lock is held")
      await active.release()
      const stale = await acquireLock(store, { staleAfterMs: 30_000, timeoutMs: 0 })
      const recoveredLock = await acquireLock(store, { staleAfterMs: 0, timeoutMs: 0 })
      expect(recoveredLock.token).not.toBe(stale.token)
      await recoveredLock.release()
      await stale.release()
    }
  })
})
