import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  createAesGcmCipher,
  createGitDbDataSource,
  defineEntity,
  LocalEncryptedStore,
} from "../../dist/src/index.js"

const Account = defineEntity({
  columns: {
    id: "STRING",
    tier: "STRING",
    status: "STRING",
  },
  indexes: [{ columns: ["status"], name: "accounts_status_idx" }],
  primaryKey: "id",
  tableName: "accounts",
})

const key = Buffer.alloc(32, 7).toString("base64url")
const root = await mkdtemp(join(tmpdir(), "gitdb-api-encrypted-"))

try {
  const entities = [Account]
  const dataSource = await createGitDbDataSource({
    entities,
    store: new LocalEncryptedStore({ cipher: createAesGcmCipher(key), root }),
    synchronize: true,
  })
  const accounts = dataSource.getRepository(Account)

  await accounts.insertMany([
    { id: "acct_1", tier: "team", status: "active" },
    { id: "acct_2", tier: "free", status: "trial" },
  ])
  await accounts.saveMany([{ id: "acct_2", tier: "pro", status: "active" }])

  const reopened = await createGitDbDataSource({
    entities,
    store: new LocalEncryptedStore({ cipher: createAesGcmCipher(key), root }),
    synchronize: false,
  })

  const summary = {
    activeAccounts: await reopened.getRepository(Account).find({ where: { status: "active" } }),
    example: "api-encrypted",
    mode: "local-encrypted",
    status: "ok",
  }
  process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`)
} finally {
  await rm(root, { force: true, recursive: true })
}
