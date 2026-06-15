import { GitDbStorageError } from "../errors.js"
import {
  githubStatus,
  isGitHubConflict,
  isGitHubNotFound,
  isGitHubTransient,
} from "../github/errors.js"
import type { GitHubConfig } from "../github/types.js"
import type { GitHubFetchClient } from "./github-fetch-client.js"
import { ensureGitHubFetchRepository } from "./github-fetch-repository.js"
import type { GitHubFetchTreeCommitInput } from "./github-fetch-types.js"

const MAX_TREE_COMMIT_ATTEMPTS = 5

export class GitHubFetchTreeCommitWriter {
  readonly #client: GitHubFetchClient
  readonly #config: GitHubConfig

  constructor(config: GitHubConfig, client: GitHubFetchClient) {
    this.#client = client
    this.#config = config
  }

  async commit(input: GitHubFetchTreeCommitInput): Promise<void> {
    let repositoryBootstrapped = false
    for (let attempt = 0; attempt < MAX_TREE_COMMIT_ATTEMPTS; attempt += 1) {
      try {
        await input.beforeAttempt?.()
        await this.#client.commitTree(input)
        return
      } catch (error) {
        if (!repositoryBootstrapped && isGitHubNotFound(error)) {
          await ensureGitHubFetchRepository(this.#client, this.#config)
          repositoryBootstrapped = true
          continue
        }
        if (isGitHubConflict(error)) {
          continue
        }
        if (isGitHubTransient(error)) {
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

function retryDelayMs(error: unknown, attempt: number): number {
  const retryAfter = retryAfterSeconds(error)
  if (retryAfter !== null) {
    return Math.min(retryAfter * 1000, 1000)
  }
  return 500 * (attempt + 1)
}

function retryAfterSeconds(error: unknown): number | null {
  if (!(error instanceof Error) || !("response" in error)) {
    return null
  }
  const response = error.response
  if (
    typeof response !== "object" ||
    response === null ||
    !("headers" in response) ||
    typeof response.headers !== "object" ||
    response.headers === null
  ) {
    return null
  }
  const headers = response.headers
  if (!("retry-after" in headers)) {
    return githubStatus(error) === 429 ? 1 : null
  }
  const value = Number.parseInt(String(headers["retry-after"]), 10)
  return Number.isFinite(value) && value >= 0 ? value : null
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}
