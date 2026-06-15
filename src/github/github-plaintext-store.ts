import { Octokit } from "@octokit/rest"
import { GitDbStorageError } from "../errors.js"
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
import { DEFAULT_VISIBLE_SNAPSHOT_PAGE_SIZE_BYTES } from "../storage/visible-pages.js"
import type {
  GitDbManifest,
  PersistedMutation,
  SegmentId,
  VisibleDatabaseSnapshot,
} from "../types.js"
import { isGitHubNotFound } from "./errors.js"
import type { GitHubTreeEntry } from "./git-database-client.js"
import {
  githubVisibleSnapshotEntries,
  readGitHubVisibleSnapshot,
} from "./github-visible-snapshot.js"
import { GitHubTreeCommitWriter } from "./tree-commit-writer.js"
import { type GitHubConfig, GitHubDirectoryEntrySchema, GitHubFileSchema } from "./types.js"

const GITHUB_API_VERSION = "2022-11-28"

export type GitHubPlaintextStoreOptions = {
  readonly visibleSnapshotPageSizeBytes?: number
}

export class GitHubPlaintextStore implements GitDbStore {
  readonly capabilities = storeCapabilities({
    remote: true,
    treeCommits: true,
    visibleSnapshots: true,
  })
  readonly #octokit: Octokit
  readonly #config: GitHubConfig
  readonly #writer: GitHubTreeCommitWriter
  readonly #visibleSnapshotPageSizeBytes: number

  constructor(config: GitHubConfig, options: GitHubPlaintextStoreOptions = {}) {
    this.#octokit = new Octokit({
      auth: config.token,
      request: {
        headers: {
          "X-GitHub-Api-Version": GITHUB_API_VERSION,
        },
      },
    })
    this.#config = config
    this.#writer = new GitHubTreeCommitWriter(config, this.#octokit)
    this.#visibleSnapshotPageSizeBytes =
      options.visibleSnapshotPageSizeBytes ?? DEFAULT_VISIBLE_SNAPSHOT_PAGE_SIZE_BYTES
  }

  async readManifest(): Promise<GitDbManifest | null> {
    const payload = await this.#readNullable(`${this.#config.prefix}/manifest.json`)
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
      const payload = await this.#readNullable(`${this.#config.prefix}/log/${segment}.json`)
      if (payload === null) {
        throw new GitDbStorageError(`missing GitHub plaintext mutation segment ${segment}`)
      }
      mutations.push(parsePlaintextMutation(payload))
    }
    return mutations
  }

  async readVisibleSnapshot(): Promise<VisibleDatabaseSnapshot | null> {
    return await readGitHubVisibleSnapshot({
      prefix: this.#config.prefix,
      readNullable: (path) => this.#readNullable(path),
      readTableNames: () => this.#readTableNames(),
    })
  }

  async writeVisibleSnapshot(snapshot: VisibleDatabaseSnapshot): Promise<void> {
    await this.#commitTree({
      entries: githubVisibleSnapshotEntries(
        this.#config.prefix,
        snapshot,
        this.#visibleSnapshotPageSizeBytes,
      ),
      message: `gitdb sync plaintext snapshot ${snapshot.sequence ?? "latest"}`,
    })
  }

  async #readTableNames(): Promise<readonly string[]> {
    try {
      const response = await this.#octokit.repos.getContent({
        owner: this.#config.owner,
        path: this.#config.prefix,
        ref: this.#config.branch,
        repo: this.#config.repo,
      })
      if (!Array.isArray(response.data)) {
        return []
      }
      return response.data
        .map((entry) => GitHubDirectoryEntrySchema.safeParse(entry))
        .filter((entry) => entry.success)
        .map((entry) => entry.data)
        .filter((entry) => entry.type === "dir" && entry.name !== "log")
        .map((entry) => entry.name)
    } catch (error) {
      if (isGitHubNotFound(error)) {
        return []
      }
      throw error
    }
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
}

function plaintextEntry(path: string, value: unknown): GitHubTreeEntry {
  return { content: stringifyPlaintext(value), path }
}
