import { Octokit } from "@octokit/rest"
import { z } from "zod"
import type { Cipher } from "../crypto/aes-gcm.js"
import { GitDbStorageError } from "../errors.js"
import {
  type GitDbCommitBatch,
  type GitDbCommitResult,
  type GitDbStore,
  storeCapabilities,
} from "../storage/store.js"
import {
  type GitDbManifest,
  type GitDbManifestMetadata,
  type PersistedMutation,
  type SegmentId,
  segmentId,
} from "../types.js"
import { isGitHubNotFound } from "./errors.js"
import type { GitHubTreeEntry } from "./git-database-client.js"
import { GitHubTreeCommitWriter } from "./tree-commit-writer.js"
import { type GitHubConfig, GitHubFileSchema } from "./types.js"

const ManifestSchema = z.object({
  version: z.union([z.literal(1), z.literal(2)]),
  sequence: z.number().int().nonnegative(),
  createdAt: z.string(),
  updatedAt: z.string(),
  logSegments: z.array(z.string()),
  metadata: z
    .object({
      migratedFrom: z.literal(1).optional(),
      storageEngine: z.literal("gitdb"),
    })
    .optional(),
})

const MutationSchema = z.object({
  sequence: z.number().int().positive(),
  sql: z.string(),
  at: z.string(),
})

const GITHUB_API_VERSION = "2022-11-28"

export class GitHubEncryptedStore implements GitDbStore {
  readonly capabilities = storeCapabilities({ encrypted: true, remote: true, treeCommits: true })
  readonly #octokit: Octokit
  readonly #config: GitHubConfig
  readonly #cipher: Cipher
  readonly #writer: GitHubTreeCommitWriter

  constructor(config: GitHubConfig, cipher: Cipher) {
    this.#octokit = new Octokit({
      auth: config.token,
      request: {
        headers: {
          "X-GitHub-Api-Version": GITHUB_API_VERSION,
        },
      },
    })
    this.#config = config
    this.#cipher = cipher
    this.#writer = new GitHubTreeCommitWriter(config, this.#octokit)
  }

  async readManifest(): Promise<GitDbManifest | null> {
    const path = `${this.#config.prefix}/manifest.enc`
    const payload = await this.#readNullable(path)
    if (payload === null) {
      return null
    }
    try {
      const parsed = ManifestSchema.parse(JSON.parse(this.#cipher.open(payload).toString("utf8")))
      const manifest = {
        createdAt: parsed.createdAt,
        logSegments: parsed.logSegments.map(segmentId),
        sequence: parsed.sequence,
        updatedAt: parsed.updatedAt,
        version: parsed.version,
      }
      const metadata = normalizeManifestMetadata(parsed.metadata)
      return metadata === undefined ? manifest : { ...manifest, metadata }
    } catch (error: unknown) {
      if (error instanceof Error) {
        throw manifestReadError(path, error)
      }
      throw manifestReadError(path, new GitDbStorageError(String(error)))
    }
  }

  async writeManifest(manifest: GitDbManifest): Promise<void> {
    await this.#commitTree({
      entries: [this.#encryptedEntry(`${this.#config.prefix}/manifest.enc`, manifest)],
      message: "gitdb sync manifest",
    })
  }

  async appendMutation(mutation: PersistedMutation): Promise<SegmentId> {
    const id = segmentId(mutation.sequence.toString().padStart(20, "0"))
    await this.#commitTree({
      entries: [this.#encryptedEntry(`${this.#config.prefix}/log/${id}.enc`, mutation)],
      message: "gitdb sync segment",
    })
    return id
  }

  async commitBatch(batch: GitDbCommitBatch): Promise<GitDbCommitResult> {
    const segments = batch.mutations.map((mutation) =>
      segmentId(mutation.sequence.toString().padStart(20, "0")),
    )
    await this.#commitTree({
      beforeAttempt: () => this.#assertManifestCompareAndSwap(batch.compareAndSwap),
      entries: [
        ...batch.mutations.map((mutation) =>
          this.#encryptedEntry(
            `${this.#config.prefix}/log/${segmentId(mutation.sequence.toString().padStart(20, "0"))}.enc`,
            mutation,
          ),
        ),
        this.#encryptedEntry(`${this.#config.prefix}/manifest.enc`, batch.manifest),
      ],
      message: `gitdb sync encrypted batch ${batch.manifest.sequence}`,
    })
    return { manifest: batch.manifest, segments }
  }

  async readMutations(segments: readonly SegmentId[]): Promise<readonly PersistedMutation[]> {
    const mutations: PersistedMutation[] = []
    for (const segment of segments) {
      const payload = await this.#readNullable(`${this.#config.prefix}/log/${segment}.enc`)
      if (payload === null) {
        throw new GitDbStorageError(`missing GitHub mutation segment ${segment}`)
      }
      mutations.push(MutationSchema.parse(JSON.parse(this.#cipher.open(payload).toString("utf8"))))
    }
    return mutations
  }

  async #readNullable(path: string): Promise<string | null> {
    try {
      const response = await this.#octokit.repos.getContent({
        owner: this.#config.owner,
        repo: this.#config.repo,
        path,
        ref: this.#config.branch,
      })
      const parsed = GitHubFileSchema.safeParse(response.data)
      if (!parsed.success) {
        throw new GitDbStorageError(`GitHub path is not a file: ${path}`)
      }
      return Buffer.from(parsed.data.content, "base64").toString("utf8")
    } catch (error) {
      if (isGitHubNotFound(error)) {
        return null
      }
      throw error
    }
  }

  async #commitTree(input: {
    readonly beforeAttempt?: () => Promise<void>
    readonly entries: readonly GitHubTreeEntry[]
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
    if (currentSequence === null && compareAndSwap.expectedSequence === 0) {
      return
    }
    if (currentSequence !== compareAndSwap.expectedSequence) {
      throw new GitDbStorageError(
        `manifest compare-and-swap failed: expected sequence ${compareAndSwap.expectedSequence}, got ${currentSequence}`,
      )
    }
  }

  #encryptedEntry(path: string, value: unknown): GitHubTreeEntry {
    const sealed = this.#cipher.seal(Buffer.from(JSON.stringify(value), "utf8"))
    return { content: sealed, path }
  }
}

function manifestReadError(path: string, error: Error): GitDbStorageError {
  return new GitDbStorageError(`failed to read GitHub manifest at ${path}: ${error.message}`)
}

function normalizeManifestMetadata(
  metadata: { readonly migratedFrom?: 1 | undefined; readonly storageEngine: "gitdb" } | undefined,
): GitDbManifestMetadata | undefined {
  if (metadata === undefined) {
    return undefined
  }
  return metadata.migratedFrom === undefined
    ? { storageEngine: metadata.storageEngine }
    : { migratedFrom: metadata.migratedFrom, storageEngine: metadata.storageEngine }
}
