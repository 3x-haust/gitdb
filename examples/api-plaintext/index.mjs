import { Octokit } from "@octokit/rest"
import { z } from "zod"
import { defineTable, GitDb, GitHubPlaintextStore } from "../../dist/src/index.js"

const DEFAULT_DATABASE_REPO = "gitdb-example-db"

const PersonRow = z.object({
  id: z.string(),
  name: z.string(),
  team: z.string(),
})

const Person = defineTable({
  columns: {
    id: "STRING",
    name: "STRING",
    team: "STRING",
  },
  indexes: [{ columns: ["team"], name: "people_team_idx" }],
  name: "people",
  primaryKey: "id",
  row: PersonRow,
})

const config = githubConfig("plaintext")
const store = new GitHubPlaintextStore(config)
const db = await GitDb.open({ store, syncSchema: true, tables: [Person] })
const people = db.table(Person)

await people.upsertMany([
  { id: "p1", name: "Lin", team: "storage" },
  { id: "p2", name: "Ada", team: "runtime" },
  { id: "p3", name: "Grace", team: "storage" },
])

const remoteManifestPath = `${config.prefix}/manifest.json`
await readGitHubFile(config, remoteManifestPath)
const rows = await readRowsFromGitHub(async () => {
  const verificationDb = await GitDb.open({
    store: new GitHubPlaintextStore(config),
    tables: [Person],
  })
  return await verificationDb.table(Person).select({ team: "storage" })
}, 2)

const summary = {
  branch: config.branch,
  example: "api-plaintext",
  mode: "github-plaintext",
  prefix: config.prefix,
  remoteManifestPath,
  remoteVerified: true,
  repo: `${config.owner}/${config.repo}`,
  rows,
  status: "ok",
}
process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`)

function githubConfig(mode) {
  const basePrefix = requiredEnv("GITDB_GITHUB_PREFIX", "gitdb/v1")
  return {
    branch: requiredEnv("GITDB_GITHUB_BRANCH", "main"),
    owner: requiredEnv("GITDB_GITHUB_OWNER"),
    prefix: `${basePrefix}/examples/${mode}`,
    repo: requiredEnv("GITDB_GITHUB_REPO", DEFAULT_DATABASE_REPO),
    token: requiredEnv("GITDB_GITHUB_TOKEN"),
  }
}

function requiredEnv(name, fallback) {
  const value = process.env[name] ?? fallback
  if (value === undefined || value.trim().length === 0) {
    throw new Error(`${name} is required for GitHub-backed examples`)
  }
  return value
}

async function readGitHubFile(config, path) {
  const octokit = new Octokit({ auth: config.token })
  const response = await octokit.repos.getContent({
    owner: config.owner,
    path,
    ref: config.branch,
    repo: config.repo,
  })
  if (Array.isArray(response.data) || response.data.type !== "file") {
    throw new Error(`GitHub path is not a file: ${path}`)
  }
  return Buffer.from(response.data.content, "base64").toString("utf8")
}

async function readRowsFromGitHub(selectRows, expectedCount) {
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const rows = await selectRows()
    if (rows.length === expectedCount) {
      return rows
    }
    await delay(750)
  }
  throw new Error(`GitHub read-back did not return ${expectedCount} rows`)
}

async function delay(milliseconds) {
  await new Promise((resolve) => setTimeout(resolve, milliseconds))
}
