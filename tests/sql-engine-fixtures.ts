import {
  commitBatchWithV1Store,
  type GitDbCommitBatch,
  type GitDbCommitResult,
  type GitDbStore,
  storeCapabilities,
} from "../src/storage/store.js"
import type {
  GitDbManifest,
  PersistedMutation,
  SegmentId,
  VisibleDatabaseSnapshot,
} from "../src/types.js"

export class CountingBatchStore implements GitDbStore {
  readonly capabilities = storeCapabilities({ atomicLocal: true })
  readonly #delegate: GitDbStore
  appendMutationCalls = 0
  commitBatchCalls = 0
  writeManifestCalls = 0

  constructor(delegate: GitDbStore) {
    this.#delegate = delegate
  }

  resetCounts(): void {
    this.appendMutationCalls = 0
    this.commitBatchCalls = 0
    this.writeManifestCalls = 0
  }

  async readManifest(): Promise<GitDbManifest | null> {
    return await this.#delegate.readManifest()
  }

  async writeManifest(manifest: GitDbManifest): Promise<void> {
    this.writeManifestCalls += 1
    await this.#delegate.writeManifest(manifest)
  }

  async appendMutation(mutation: PersistedMutation): Promise<SegmentId> {
    this.appendMutationCalls += 1
    return await this.#delegate.appendMutation(mutation)
  }

  async readMutations(segments: readonly SegmentId[]): Promise<readonly PersistedMutation[]> {
    return await this.#delegate.readMutations(segments)
  }

  async readVisibleSnapshot(): Promise<VisibleDatabaseSnapshot | null> {
    return (await this.#delegate.readVisibleSnapshot?.()) ?? null
  }

  async writeVisibleSnapshot(snapshot: VisibleDatabaseSnapshot): Promise<void> {
    await this.#delegate.writeVisibleSnapshot?.(snapshot)
  }

  async commitBatch(batch: GitDbCommitBatch): Promise<GitDbCommitResult> {
    this.commitBatchCalls += 1
    return await commitBatchWithV1Store(this, batch)
  }
}
