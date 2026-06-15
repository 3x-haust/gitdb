import { z } from "zod"
import { GitDbStorageError } from "../errors.js"
import { isGitHubNotFound } from "../github/errors.js"
import { type GitHubConfig, GitHubFileSchema } from "../github/types.js"
import { base64ToText } from "./base64.js"
import {
  DEFAULT_GITHUB_API_BASE_URL,
  DEFAULT_GITHUB_FETCH_TIMEOUT_MS,
  DEFAULT_TREE_ENTRY_MODE,
  DEFAULT_TREE_ENTRY_TYPE,
  GITHUB_API_VERSION,
  type GitHubFetch,
  GitHubFetchError,
  type GitHubFetchStoreOptions,
  type GitHubFetchTreeCommitInput,
  type GitHubFetchTreeCommitResult,
  type GitHubFetchTreeEntry,
} from "./github-fetch-types.js"

const UserSchema = z.object({ login: z.string().min(1) })
const RepositorySchema = z.object({ default_branch: z.string().min(1) })
const RefSchema = z.object({ object: z.object({ sha: z.string().min(1) }) })
const CommitSchema = z.object({ tree: z.object({ sha: z.string().min(1) }) })
const ShaSchema = z.object({ sha: z.string().min(1) })

export class GitHubFetchClient {
  readonly #apiBaseUrl: string
  readonly #config: GitHubConfig
  readonly #fetch: GitHubFetch
  readonly #timeoutMs: number

  constructor(config: GitHubConfig, options: GitHubFetchStoreOptions = {}) {
    this.#apiBaseUrl = trimTrailingSlash(options.apiBaseUrl ?? DEFAULT_GITHUB_API_BASE_URL)
    this.#config = config
    this.#fetch = options.fetch ?? defaultFetch()
    this.#timeoutMs = options.timeoutMs ?? DEFAULT_GITHUB_FETCH_TIMEOUT_MS
  }

  async readFile(path: string): Promise<string | null> {
    try {
      const data = await this.#requestJson(
        "GET",
        `/repos/${this.#config.owner}/${this.#config.repo}/contents/${encodePath(path)}?ref=${encodeURIComponent(this.#config.branch)}`,
      )
      return base64ToText(GitHubFileSchema.parse(data).content)
    } catch (error) {
      if (isGitHubNotFound(error)) {
        return null
      }
      throw error
    }
  }

  async readRepositoryDefaultBranch(): Promise<string | null> {
    try {
      const data = await this.#requestJson(
        "GET",
        `/repos/${this.#config.owner}/${this.#config.repo}`,
      )
      return RepositorySchema.parse(data).default_branch
    } catch (error) {
      if (isGitHubNotFound(error)) {
        return null
      }
      throw error
    }
  }

  async createPublicRepository(): Promise<string> {
    const user = UserSchema.parse(await this.#requestJson("GET", "/user"))
    const path =
      user.login === this.#config.owner ? "/user/repos" : `/orgs/${this.#config.owner}/repos`
    const data = await this.#requestJson("POST", path, {
      auto_init: true,
      description: "GitDB database repository",
      name: this.#config.repo,
      private: false,
    })
    return RepositorySchema.parse(data).default_branch
  }

  async branchExists(branch: string): Promise<boolean> {
    try {
      await this.#requestJson(
        "GET",
        `/repos/${this.#config.owner}/${this.#config.repo}/branches/${encodeURIComponent(branch)}`,
      )
      return true
    } catch (error) {
      if (isGitHubNotFound(error)) {
        return false
      }
      throw error
    }
  }

  async readRefSha(ref: string): Promise<string> {
    const data = await this.#requestJson(
      "GET",
      `/repos/${this.#config.owner}/${this.#config.repo}/git/ref/${encodeRef(ref)}`,
    )
    return RefSchema.parse(data).object.sha
  }

  async createRef(ref: string, sha: string): Promise<void> {
    await this.#requestJson("POST", `/repos/${this.#config.owner}/${this.#config.repo}/git/refs`, {
      ref,
      sha,
    })
  }

  async commitTree(input: GitHubFetchTreeCommitInput): Promise<GitHubFetchTreeCommitResult> {
    const baseCommitSha = await this.readRefSha(`heads/${this.#config.branch}`)
    const baseTreeSha = await this.#readCommitTreeSha(baseCommitSha)
    const treeSha = await this.#createTree(baseTreeSha, input.entries)
    const commitSha = await this.#createCommit(input.message, treeSha, baseCommitSha)
    await this.#updateBranch(commitSha)
    return { baseCommitSha, commitSha, treeSha }
  }

  async #readCommitTreeSha(commitSha: string): Promise<string> {
    const data = await this.#requestJson(
      "GET",
      `/repos/${this.#config.owner}/${this.#config.repo}/git/commits/${encodeURIComponent(commitSha)}`,
    )
    return CommitSchema.parse(data).tree.sha
  }

  async #createTree(
    baseTreeSha: string,
    entries: readonly GitHubFetchTreeEntry[],
  ): Promise<string> {
    const data = await this.#requestJson(
      "POST",
      `/repos/${this.#config.owner}/${this.#config.repo}/git/trees`,
      {
        base_tree: baseTreeSha,
        tree: entries.map((entry) => ({
          content: entry.content,
          mode: entry.mode ?? DEFAULT_TREE_ENTRY_MODE,
          path: entry.path,
          type: entry.type ?? DEFAULT_TREE_ENTRY_TYPE,
        })),
      },
    )
    return ShaSchema.parse(data).sha
  }

  async #createCommit(message: string, treeSha: string, baseCommitSha: string): Promise<string> {
    const data = await this.#requestJson(
      "POST",
      `/repos/${this.#config.owner}/${this.#config.repo}/git/commits`,
      {
        message,
        parents: [baseCommitSha],
        tree: treeSha,
      },
    )
    return ShaSchema.parse(data).sha
  }

  async #updateBranch(commitSha: string): Promise<void> {
    await this.#requestJson(
      "PATCH",
      `/repos/${this.#config.owner}/${this.#config.repo}/git/refs/heads/${encodeURIComponent(this.#config.branch)}`,
      { force: false, sha: commitSha },
    )
  }

  async #requestJson(method: string, path: string, body?: unknown): Promise<unknown> {
    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), this.#timeoutMs)
    const init = requestInit(method, controller.signal, this.#config.token, body)
    try {
      const response = await this.#fetch(`${this.#apiBaseUrl}${path}`, init)
      return await responseJson(response, method, path)
    } catch (error) {
      if (error instanceof GitHubFetchError) {
        throw error
      }
      if (error instanceof Error) {
        throw new GitDbStorageError(`GitHub request failed for ${method} ${path}: ${error.message}`)
      }
      throw new GitDbStorageError(`GitHub request failed for ${method} ${path}`)
    } finally {
      clearTimeout(timeout)
    }
  }
}

function requestInit(
  method: string,
  signal: AbortSignal,
  token: string,
  body: unknown,
): RequestInit {
  const base = {
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
      "X-GitHub-Api-Version": GITHUB_API_VERSION,
    },
    method,
    signal,
  } satisfies RequestInit
  if (body === undefined) {
    return base
  }
  return { ...base, body: JSON.stringify(body) }
}

async function responseJson(response: Response, method: string, path: string): Promise<unknown> {
  if (!response.ok) {
    throw new GitHubFetchError(
      `GitHub REST ${method} ${path} failed with status ${response.status}`,
      response.status,
      headersRecord(response.headers),
    )
  }
  return await response.json()
}

function defaultFetch(): GitHubFetch {
  const fetcher = globalThis.fetch
  if (fetcher === undefined) {
    throw new GitDbStorageError("@3xhaust/gitdb/browser requires fetch")
  }
  return (url, init) => fetcher(url, init)
}

function encodePath(path: string): string {
  return path.split("/").map(encodeURIComponent).join("/")
}

const encodeRef = encodePath

function headersRecord(headers: Headers): Record<string, string> {
  const result: Record<string, string> = {}
  headers.forEach((value, key) => {
    result[key] = value
  })
  return result
}

function trimTrailingSlash(value: string): string {
  return value.endsWith("/") ? value.slice(0, -1) : value
}
