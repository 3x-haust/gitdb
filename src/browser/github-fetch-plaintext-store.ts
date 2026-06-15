import { GitDbStorageError } from "../errors.js"
import type { GitHubConfig } from "../github/types.js"
import {
  parsePlaintextManifest,
  parsePlaintextMutation,
  segmentIdForSequence,
  stringifyPlaintext,
} from "../storage/plaintext-codec.js"
import {
  type GitDbCommitBatch,
  type GitDbCommitResult,
  type GitDbStore,
  storeCapabilities,
} from "../storage/store.js"
import type { GitDbManifest, PersistedMutation, SegmentId } from "../types.js"
import { GitHubFetchClient } from "./github-fetch-client.js"
import type { GitHubFetchStoreOptions, GitHubFetchTreeEntry } from "./github-fetch-types.js"
import { GitHubFetchTreeCommitWriter } from "./github-fetch-writer.js"

export type GitHubFetchPlaintextStoreOptions = GitHubFetchStoreOptions

export class GitHubFetchPlaintextStore implements GitDbStore {
  readonly capabilities = storeCapabilities({ remote: true, treeCommits: true })
  readonly #client: GitHubFetchClient
  readonly #config: GitHubConfig
  readonly #writer: GitHubFetchTreeCommitWriter

  constructor(config: GitHubConfig, options: GitHubFetchPlaintextStoreOptions = {}) {
    this.#client = new GitHubFetchClient(config, options)
    this.#config = config
    this.#writer = new GitHubFetchTreeCommitWriter(config, this.#client)
  }

  async readManifest(): Promise<GitDbManifest | null> {
    const payload = await this.#client.readFile(`${this.#config.prefix}/manifest.json`)
    return payload === null ? null : parsePlaintextManifest(payload)
  }

  async writeManifest(manifest: GitDbManifest): Promise<void> {
    await this.#commitTree({
      entries: [plaintextEntry(`${this.#config.prefix}/manifest.json`, manifest)],
      message: "gitdb sync plaintext manifest",
    })
  }

  async appendMutation(mutation: PersistedMutation): Promise<SegmentId> {
    const id = segmentIdForSequence(mutation.sequence)
    await this.#commitTree({
      entries: [plaintextEntry(`${this.#config.prefix}/log/${id}.json`, mutation)],
      message: "gitdb sync plaintext segment",
    })
    return id
  }

  async commitBatch(batch: GitDbCommitBatch): Promise<GitDbCommitResult> {
    const segments = batch.mutations.map((mutation) => segmentIdForSequence(mutation.sequence))
    await this.#commitTree({
      beforeAttempt: () => this.#assertManifestCompareAndSwap(batch.compareAndSwap),
      entries: [
        ...batch.mutations.map((mutation) =>
          plaintextEntry(
            `${this.#config.prefix}/log/${segmentIdForSequence(mutation.sequence)}.json`,
            mutation,
          ),
        ),
        plaintextEntry(`${this.#config.prefix}/manifest.json`, batch.manifest),
      ],
      message: `gitdb sync plaintext batch ${batch.manifest.sequence}`,
    })
    return { manifest: batch.manifest, segments }
  }

  async readMutations(segments: readonly SegmentId[]): Promise<readonly PersistedMutation[]> {
    const mutations: PersistedMutation[] = []
    for (const segment of segments) {
      const payload = await this.#client.readFile(`${this.#config.prefix}/log/${segment}.json`)
      if (payload === null) {
        throw new GitDbStorageError(`missing GitHub plaintext mutation segment ${segment}`)
      }
      mutations.push(parsePlaintextMutation(payload))
    }
    return mutations
  }

  async #commitTree(input: {
    readonly beforeAttempt?: () => Promise<void>
    readonly entries: readonly GitHubFetchTreeEntry[]
    readonly message: string
  }): Promise<void> {
    if (input.entries.length === 0) {
      return
    }
    await this.#writer.commit(input)
  }

  async #assertManifestCompareAndSwap(
    compareAndSwap: GitDbCommitBatch["compareAndSwap"],
  ): Promise<void> {
    if (compareAndSwap === undefined) {
      return
    }
    const current = await this.readManifest()
    const currentSequence = current?.sequence ?? null
    if (currentSequence !== compareAndSwap.expectedSequence) {
      throw new GitDbStorageError(
        `manifest compare-and-swap failed: expected sequence ${compareAndSwap.expectedSequence}, got ${currentSequence}`,
      )
    }
  }
}

function plaintextEntry(path: string, value: unknown): GitHubFetchTreeEntry {
  return { content: stringifyPlaintext(value), path }
}
