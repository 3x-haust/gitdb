import type { Octokit } from "@octokit/rest"
import { GitDbStorageError } from "../errors.js"
import { isGitHubNotFound } from "./errors.js"
import {
  GitHubGitDatabaseClient,
  GitHubGitDatabaseConflictError,
  GitHubGitDatabaseRateLimitError,
  GitHubGitDatabaseTransientError,
  type GitHubTreeEntry,
} from "./git-database-client.js"
import { ensureGitHubRepository } from "./repository.js"
import type { GitHubConfig } from "./types.js"

const MAX_TREE_COMMIT_ATTEMPTS = 5

export type GitHubTreeCommitInput = {
  readonly beforeAttempt?: () => Promise<void>
  readonly entries: readonly GitHubTreeEntry[]
  readonly message: string
}

export class GitHubTreeCommitWriter {
  readonly #config: GitHubConfig
  readonly #gitClient: GitHubGitDatabaseClient
  readonly #octokit: Octokit

  constructor(config: GitHubConfig, octokit: Octokit) {
    this.#config = config
    this.#gitClient = new GitHubGitDatabaseClient(config)
    this.#octokit = octokit
  }

  async commit(input: GitHubTreeCommitInput): Promise<void> {
    let repositoryBootstrapped = false
    for (let attempt = 0; attempt < MAX_TREE_COMMIT_ATTEMPTS; attempt += 1) {
      try {
        await input.beforeAttempt?.()
        await this.#gitClient.commitTree(input)
        return
      } catch (error) {
        if (isBootstrapNeeded(error, repositoryBootstrapped)) {
          await ensureGitHubRepository(this.#octokit, this.#config)
          repositoryBootstrapped = true
          continue
        }
        if (error instanceof GitHubGitDatabaseConflictError) {
          continue
        }
        if (error instanceof GitHubGitDatabaseTransientError) {
          await sleep(retryDelayMs(error, attempt))
          continue
        }
        throw error
      }
    }
    throw new GitDbStorageError(
      `GitHub tree commit did not settle for ${this.#config.owner}/${this.#config.repo}@${this.#config.branch}`,
    )
  }
}

function isBootstrapNeeded(error: unknown, repositoryBootstrapped: boolean): boolean {
  return !repositoryBootstrapped && isGitHubNotFound(error)
}

function retryDelayMs(error: GitHubGitDatabaseTransientError, attempt: number): number {
  if (error instanceof GitHubGitDatabaseRateLimitError && error.retryAfterSeconds !== null) {
    return Math.min(error.retryAfterSeconds * 1000, 1000)
  }
  return 500 * (attempt + 1)
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}
