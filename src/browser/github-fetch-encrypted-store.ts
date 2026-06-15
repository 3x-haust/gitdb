import { GitDbStorageError } from "../errors.js"
import type { GitHubConfig } from "../github/types.js"
import {
  parsePlaintextManifest,
  parsePlaintextMutation,
  segmentIdForSequence,
} from "../storage/plaintext-codec.js"
import {
  type GitDbCommitBatch,
  type GitDbCommitResult,
  type GitDbStore,
  storeCapabilities,
} from "../storage/store.js"
import type { GitDbManifest, PersistedMutation, SegmentId } from "../types.js"
import { bytesToUtf8, utf8ToBytes } from "./base64.js"
import { GitHubFetchClient } from "./github-fetch-client.js"
import type { GitHubFetchStoreOptions, GitHubFetchTreeEntry } from "./github-fetch-types.js"
import { GitHubFetchTreeCommitWriter } from "./github-fetch-writer.js"
import type { WebAesGcmCipher } from "./web-aes-gcm.js"

export type GitHubFetchEncryptedStoreOptions = GitHubFetchStoreOptions

export class GitHubFetchEncryptedStore implements GitDbStore {
  readonly capabilities = storeCapabilities({ encrypted: true, remote: true, treeCommits: true })
  readonly #cipher: WebAesGcmCipher
  readonly #client: GitHubFetchClient
  readonly #config: GitHubConfig
  readonly #writer: GitHubFetchTreeCommitWriter

  constructor(
    config: GitHubConfig,
    cipher: WebAesGcmCipher,
    options: GitHubFetchEncryptedStoreOptions = {},
  ) {
    this.#cipher = cipher
    this.#client = new GitHubFetchClient(config, options)
    this.#config = config
    this.#writer = new GitHubFetchTreeCommitWriter(config, this.#client)
  }

  async readManifest(): Promise<GitDbManifest | null> {
    const path = `${this.#config.prefix}/manifest.enc`
    const payload = await this.#client.readFile(path)
    if (payload === null) {
      return null
    }
    try {
      return parsePlaintextManifest(bytesToUtf8(await this.#cipher.open(payload)))
    } catch (error) {
      if (error instanceof Error) {
        throw new GitDbStorageError(`failed to read GitHub manifest at ${path}: ${error.message}`)
      }
      throw new GitDbStorageError(`failed to read GitHub manifest at ${path}`)
    }
  }

  async writeManifest(manifest: GitDbManifest): Promise<void> {
    await this.#commitTree({
      entries: [await this.#encryptedEntry(`${this.#config.prefix}/manifest.enc`, manifest)],
      message: "gitdb sync encrypted manifest",
    })
  }

  async appendMutation(mutation: PersistedMutation): Promise<SegmentId> {
    const id = segmentIdForSequence(mutation.sequence)
    await this.#commitTree({
      entries: [await this.#encryptedEntry(`${this.#config.prefix}/log/${id}.enc`, mutation)],
      message: "gitdb sync encrypted segment",
    })
    return id
  }

  async commitBatch(batch: GitDbCommitBatch): Promise<GitDbCommitResult> {
    const segments = batch.mutations.map((mutation) => segmentIdForSequence(mutation.sequence))
    const mutationEntries = await Promise.all(
      batch.mutations.map((mutation) =>
        this.#encryptedEntry(
          `${this.#config.prefix}/log/${segmentIdForSequence(mutation.sequence)}.enc`,
          mutation,
        ),
      ),
    )
    await this.#commitTree({
      beforeAttempt: () => this.#assertManifestCompareAndSwap(batch.compareAndSwap),
      entries: [
        ...mutationEntries,
        await this.#encryptedEntry(`${this.#config.prefix}/manifest.enc`, batch.manifest),
      ],
      message: `gitdb sync encrypted batch ${batch.manifest.sequence}`,
    })
    return { manifest: batch.manifest, segments }
  }

  async readMutations(segments: readonly SegmentId[]): Promise<readonly PersistedMutation[]> {
    const mutations: PersistedMutation[] = []
    for (const segment of segments) {
      const payload = await this.#client.readFile(`${this.#config.prefix}/log/${segment}.enc`)
      if (payload === null) {
        throw new GitDbStorageError(`missing GitHub encrypted mutation segment ${segment}`)
      }
      mutations.push(parsePlaintextMutation(bytesToUtf8(await this.#cipher.open(payload))))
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

  async #encryptedEntry(path: string, value: unknown): Promise<GitHubFetchTreeEntry> {
    return { content: await this.#cipher.seal(utf8ToBytes(JSON.stringify(value))), path }
  }
}
