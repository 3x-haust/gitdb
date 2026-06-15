import { Octokit } from "@octokit/rest"
import { z } from "zod"
import { GitDbStorageError } from "../errors.js"
import { githubStatus, isGitHubConflict, isGitHubTransient } from "./errors.js"
import type { GitHubConfig } from "./types.js"

const GITHUB_API_VERSION = "2022-11-28"
const DEFAULT_FILE_MODE = "100644"
const DEFAULT_TREE_TYPE = "blob"

const GitRefResponseSchema = z.object({
  object: z.object({
    sha: z.string().min(1),
  }),
})

const GitCommitResponseSchema = z.object({
  tree: z.object({
    sha: z.string().min(1),
  }),
})

const GitShaResponseSchema = z.object({
  sha: z.string().min(1),
})

const GitHubErrorContextSchema = z.object({
  response: z
    .object({
      headers: z.record(z.string(), z.unknown()).optional(),
    })
    .optional(),
  status: z.number().int(),
})

export type GitHubTreeEntry = {
  readonly content: string
  readonly mode?: typeof DEFAULT_FILE_MODE
  readonly path: string
  readonly type?: typeof DEFAULT_TREE_TYPE
}

export type GitHubTreeCommitInput = {
  readonly entries: readonly GitHubTreeEntry[]
  readonly message: string
}

export type GitHubTreeCommitResult = {
  readonly baseCommitSha: string
  readonly commitSha: string
  readonly treeSha: string
}

export class GitHubGitDatabaseConflictError extends GitDbStorageError {
  readonly name: string = "GitHubGitDatabaseConflictError"
}

export class GitHubGitDatabaseTransientError extends GitDbStorageError {
  readonly name: string = "GitHubGitDatabaseTransientError"
}

export class GitHubGitDatabaseRateLimitError extends GitHubGitDatabaseTransientError {
  readonly name: string = "GitHubGitDatabaseRateLimitError"

  constructor(
    message: string,
    readonly retryAfterSeconds: number | null,
  ) {
    super(message)
  }
}

export class GitHubGitDatabaseClient {
  readonly #config: GitHubConfig
  readonly #octokit: Octokit

  constructor(config: GitHubConfig) {
    this.#config = config
    this.#octokit = new Octokit({
      auth: config.token,
      request: {
        headers: {
          "X-GitHub-Api-Version": GITHUB_API_VERSION,
        },
      },
    })
  }

  async commitTree(input: GitHubTreeCommitInput): Promise<GitHubTreeCommitResult> {
    try {
      const baseCommitSha = await this.#readBaseCommitSha()
      const baseTreeSha = await this.#readBaseTreeSha(baseCommitSha)
      const treeSha = await this.#createTree(baseTreeSha, input.entries)
      const commitSha = await this.#createCommit(input.message, treeSha, baseCommitSha)
      await this.#updateBranch(commitSha)
      return { baseCommitSha, commitSha, treeSha }
    } catch (error) {
      throw classifyGitDatabaseError(this.#config, error)
    }
  }

  async #readBaseCommitSha(): Promise<string> {
    const response = await this.#octokit.git.getRef({
      owner: this.#config.owner,
      ref: `heads/${this.#config.branch}`,
      repo: this.#config.repo,
    })
    return GitRefResponseSchema.parse(response.data).object.sha
  }

  async #readBaseTreeSha(baseCommitSha: string): Promise<string> {
    const response = await this.#octokit.git.getCommit({
      commit_sha: baseCommitSha,
      owner: this.#config.owner,
      repo: this.#config.repo,
    })
    return GitCommitResponseSchema.parse(response.data).tree.sha
  }

  async #createTree(baseTreeSha: string, entries: readonly GitHubTreeEntry[]): Promise<string> {
    const response = await this.#octokit.git.createTree({
      base_tree: baseTreeSha,
      owner: this.#config.owner,
      repo: this.#config.repo,
      tree: entries.map((entry) => ({
        content: entry.content,
        mode: entry.mode ?? DEFAULT_FILE_MODE,
        path: entry.path,
        type: entry.type ?? DEFAULT_TREE_TYPE,
      })),
    })
    return GitShaResponseSchema.parse(response.data).sha
  }

  async #createCommit(message: string, treeSha: string, baseCommitSha: string): Promise<string> {
    const response = await this.#octokit.git.createCommit({
      message,
      owner: this.#config.owner,
      parents: [baseCommitSha],
      repo: this.#config.repo,
      tree: treeSha,
    })
    return GitShaResponseSchema.parse(response.data).sha
  }

  async #updateBranch(commitSha: string): Promise<void> {
    await this.#octokit.git.updateRef({
      force: false,
      owner: this.#config.owner,
      ref: `heads/${this.#config.branch}`,
      repo: this.#config.repo,
      sha: commitSha,
    })
  }
}

function classifyGitDatabaseError(config: GitHubConfig, error: unknown): Error {
  const rateLimit = rateLimitContext(error)
  if (rateLimit.isRateLimited) {
    return new GitHubGitDatabaseRateLimitError(
      rateLimitMessage(config, rateLimit.retryAfterSeconds),
      rateLimit.retryAfterSeconds,
    )
  }
  if (isGitHubConflict(error)) {
    return new GitHubGitDatabaseConflictError(
      `GitHub branch ${config.owner}/${config.repo}@${config.branch} moved before GitDB could update it.`,
    )
  }
  if (isGitHubTransient(error)) {
    const status = githubStatus(error)
    return new GitHubGitDatabaseTransientError(
      `GitHub Git Database API returned transient status ${status} for ${config.owner}/${config.repo}@${config.branch}.`,
    )
  }
  return error instanceof Error ? error : new GitDbStorageError("unknown GitHub Git Database error")
}

type RateLimitContext = {
  readonly isRateLimited: boolean
  readonly retryAfterSeconds: number | null
}

function rateLimitContext(error: unknown): RateLimitContext {
  const parsed = GitHubErrorContextSchema.safeParse(error)
  if (!parsed.success) {
    return { isRateLimited: false, retryAfterSeconds: null }
  }
  const retryAfterSeconds = parseRetryAfter(parsed.data.response?.headers?.["retry-after"] ?? null)
  const remaining = normalizeHeader(parsed.data.response?.headers?.["x-ratelimit-remaining"])
  const status = parsed.data.status
  return {
    isRateLimited: status === 429 || retryAfterSeconds !== null || remaining === "0",
    retryAfterSeconds,
  }
}

function rateLimitMessage(config: GitHubConfig, retryAfterSeconds: number | null): string {
  const retry =
    retryAfterSeconds === null
      ? "Retry timing was not provided."
      : `Retry after ${retryAfterSeconds}s.`
  return `GitHub rate limited GitDB writes for ${config.owner}/${config.repo}@${config.branch}. ${retry}`
}

function parseRetryAfter(value: unknown): number | null {
  const normalized = normalizeHeader(value)
  if (normalized === null) {
    return null
  }
  const retryAfterSeconds = Number.parseInt(normalized, 10)
  return Number.isFinite(retryAfterSeconds) && retryAfterSeconds >= 0 ? retryAfterSeconds : null
}

function normalizeHeader(value: unknown): string | null {
  if (typeof value === "string") {
    return value
  }
  if (typeof value === "number") {
    return value.toString()
  }
  return null
}
