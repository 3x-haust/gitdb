import { GitDbStorageError } from "../errors.js"
import { isGitHubAlreadyExists } from "../github/errors.js"
import type { GitHubConfig } from "../github/types.js"
import type { GitHubFetchClient } from "./github-fetch-client.js"

export async function ensureGitHubFetchRepository(
  client: GitHubFetchClient,
  config: GitHubConfig,
): Promise<void> {
  const defaultBranch =
    (await client.readRepositoryDefaultBranch()) ?? (await createRepository(client, config))
  if (await client.branchExists(config.branch)) {
    return
  }
  const defaultBranchSha = await client.readRefSha(`heads/${defaultBranch}`)
  try {
    await client.createRef(`refs/heads/${config.branch}`, defaultBranchSha)
  } catch (error) {
    if (isGitHubAlreadyExists(error)) {
      return
    }
    throw error
  }
}

async function createRepository(client: GitHubFetchClient, config: GitHubConfig): Promise<string> {
  try {
    return await client.createPublicRepository()
  } catch (error) {
    if (isGitHubAlreadyExists(error)) {
      const defaultBranch = await client.readRepositoryDefaultBranch()
      if (defaultBranch !== null) {
        return defaultBranch
      }
    }
    throw repositoryCreateError(config, error)
  }
}

function repositoryCreateError(config: GitHubConfig, error: unknown): GitDbStorageError {
  const suffix =
    error instanceof Error && "status" in error ? ` GitHub status: ${String(error.status)}.` : ""
  return new GitDbStorageError(
    [
      `GitDB could not create public database repo ${config.owner}/${config.repo}.`,
      "Create the repo manually, or use a token allowed to create repositories for that owner.",
      "For organization owners, the token user must be allowed to create repositories in the organization.",
      suffix,
    ].join(" "),
  )
}
