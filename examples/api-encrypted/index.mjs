import { z } from "zod"
import {
  createWebAesGcmCipher,
  defineTable,
  GitDb,
  GitHubFetchEncryptedStore,
} from "../../dist/src/browser.js"

const DEFAULT_DATABASE_REPO = "gitdb-example-db"

const AccountRow = z.object({
  id: z.string(),
  status: z.string(),
  tier: z.string(),
})

const Account = defineTable({
  columns: {
    id: "STRING",
    status: "STRING",
    tier: "STRING",
  },
  indexes: [{ columns: ["status"], name: "accounts_status_idx" }],
  name: "accounts",
  primaryKey: "id",
  row: AccountRow,
})

const config = githubConfig("encrypted")
const cipher = await createWebAesGcmCipher(requiredEnv("GITDB_KEY"))
const store = new GitHubFetchEncryptedStore(config, cipher)
const db = await GitDb.open({ store, syncSchema: true, tables: [Account] })
const accounts = db.table(Account)

await accounts.upsertMany([
  { id: "acct_1", status: "active", tier: "team" },
  { id: "acct_2", status: "active", tier: "pro" },
])

const activeAccounts = await readRowsFromGitHub(async () => {
  const verificationDb = await GitDb.open({
    store: new GitHubFetchEncryptedStore(config, cipher),
    tables: [Account],
  })
  return await verificationDb.table(Account).select({ status: "active" })
}, 2)

const summary = {
  activeAccounts,
  branch: config.branch,
  encryption: "web-aes-gcm",
  example: "api-encrypted",
  mode: "github-encrypted",
  prefix: config.prefix,
  remoteVerified: true,
  repo: `${config.owner}/${config.repo}`,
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
