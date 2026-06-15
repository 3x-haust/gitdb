import { GitDbStorageError } from "../errors.js"

export const GITHUB_API_VERSION = "2022-11-28"
export const DEFAULT_GITHUB_API_BASE_URL = "https://api.github.com"
export const DEFAULT_GITHUB_FETCH_TIMEOUT_MS = 15_000
export const DEFAULT_TREE_ENTRY_MODE = "100644"
export const DEFAULT_TREE_ENTRY_TYPE = "blob"

export type GitHubFetch = (url: string, init?: RequestInit) => Promise<Response>

export type GitHubFetchStoreOptions = {
  readonly apiBaseUrl?: string
  readonly fetch?: GitHubFetch
  readonly timeoutMs?: number
}

export type GitHubFetchTreeEntry = {
  readonly content: string
  readonly mode?: typeof DEFAULT_TREE_ENTRY_MODE
  readonly path: string
  readonly type?: typeof DEFAULT_TREE_ENTRY_TYPE
}

export type GitHubFetchTreeCommitInput = {
  readonly beforeAttempt?: () => Promise<void>
  readonly entries: readonly GitHubFetchTreeEntry[]
  readonly message: string
}

export type GitHubFetchTreeCommitResult = {
  readonly baseCommitSha: string
  readonly commitSha: string
  readonly treeSha: string
}

export class GitHubFetchError extends GitDbStorageError {
  readonly name = "GitHubFetchError"
  readonly response: {
    readonly headers: Readonly<Record<string, string>>
  }

  constructor(
    message: string,
    readonly status: number,
    headers: Readonly<Record<string, string>>,
  ) {
    super(message)
    this.response = { headers }
  }
}
