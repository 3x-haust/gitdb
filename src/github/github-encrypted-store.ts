import { Octokit } from "@octokit/rest"
import { z } from "zod"
import type { Cipher } from "../crypto/aes-gcm.js"
import { GitDbStorageError } from "../errors.js"
import { type GitDbStore, storeCapabilities } from "../storage/store.js"
import {
  type GitDbManifest,
  type GitDbManifestMetadata,
  type PersistedMutation,
  type SegmentId,
  segmentId,
} from "../types.js"
import {
  gitHubWriteError,
  isGitHubConflict,
  isGitHubNotFound,
  isGitHubTransient,
} from "./errors.js"
import { ensureGitHubRepository } from "./repository.js"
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

type WriteFileInput = {
  readonly path: string
  readonly message: string
  readonly plaintext: unknown
}

const GITHUB_API_VERSION = "2022-11-28"

export class GitHubEncryptedStore implements GitDbStore {
  readonly capabilities = storeCapabilities({ encrypted: true, remote: true })
  readonly #octokit: Octokit
  readonly #config: GitHubConfig
  readonly #cipher: Cipher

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
    } catch (error) {
      throw manifestReadError(path, error)
    }
  }

  async writeManifest(manifest: GitDbManifest): Promise<void> {
    await this.#writeFile({
      message: "gitdb sync manifest",
      path: `${this.#config.prefix}/manifest.enc`,
      plaintext: manifest,
    })
  }

  async appendMutation(mutation: PersistedMutation): Promise<SegmentId> {
    const id = segmentId(mutation.sequence.toString().padStart(20, "0"))
    await this.#writeFile({
      message: "gitdb sync segment",
      path: `${this.#config.prefix}/log/${id}.enc`,
      plaintext: mutation,
    })
    return id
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

  async #writeFile(input: WriteFileInput): Promise<void> {
    let repositoryBootstrapped = false
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const existing = await this.#getExistingSha(input.path)
      const request = this.#writeRequest(input, existing)
      try {
        await this.#octokit.repos.createOrUpdateFileContents(request)
        return
      } catch (error) {
        if (isGitHubNotFound(error) && !repositoryBootstrapped) {
          await ensureGitHubRepository(this.#octokit, this.#config)
          repositoryBootstrapped = true
          continue
        }
        if (isGitHubConflict(error)) {
          continue
        }
        if (isGitHubTransient(error)) {
          await sleep(500 * (attempt + 1))
          continue
        }
        throw this.#writeError(input.path, error)
      }
    }
    throw new GitDbStorageError(
      `GitHub write conflict did not settle for ${this.#config.owner}/${this.#config.repo}@${this.#config.branch}:${input.path}`,
    )
  }

  #writeRequest(
    input: WriteFileInput,
    existing: string | null,
  ): Parameters<Octokit["repos"]["createOrUpdateFileContents"]>[0] {
    const sealed = this.#cipher.seal(Buffer.from(JSON.stringify(input.plaintext), "utf8"))
    return {
      branch: this.#config.branch,
      content: Buffer.from(sealed, "utf8").toString("base64"),
      message: input.message,
      owner: this.#config.owner,
      path: input.path,
      repo: this.#config.repo,
      ...(existing === null ? {} : { sha: existing }),
    }
  }

  #writeError(path: string, error: unknown): unknown {
    const writeError = gitHubWriteError(this.#config, path, error)
    return writeError ?? error
  }

  async #getExistingSha(path: string): Promise<string | null> {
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
      return parsed.data.sha
    } catch (error) {
      if (isGitHubNotFound(error)) {
        return null
      }
      throw error
    }
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

function manifestReadError(path: string, error: unknown): GitDbStorageError {
  const detail = error instanceof Error ? error.message : String(error)
  return new GitDbStorageError(`failed to read GitHub manifest at ${path}: ${detail}`)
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
