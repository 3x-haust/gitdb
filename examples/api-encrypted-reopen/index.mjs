import { mkdtemp, readdir, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  createAesGcmCipher,
  createGitDbDataSource,
  defineEntity,
  LocalEncryptedStore,
} from "../../dist/src/index.js"

const Secret = defineEntity({
  columns: {
    id: "STRING",
    payload: "STRING",
  },
  primaryKey: "id",
  tableName: "secrets",
})

const root = await mkdtemp(join(tmpdir(), "gitdb-api-encrypted-reopen-"))
const key = Buffer.alloc(32, 11).toString("base64url")
const wrongKey = Buffer.alloc(32, 12).toString("base64url")
const secretValue = "launch-code-4271"

try {
  const entities = [Secret]
  const dataSource = await createGitDbDataSource({
    entities,
    store: new LocalEncryptedStore({ cipher: createAesGcmCipher(key), root }),
    synchronize: true,
  })

  await dataSource.getRepository(Secret).insert({ id: "secret_1", payload: secretValue })

  const reopened = await createGitDbDataSource({
    entities,
    store: new LocalEncryptedStore({ cipher: createAesGcmCipher(key), root }),
    synchronize: false,
  })
  const rows = await reopened.getRepository(Secret).find()
  const storedText = await readTree(root)
  const leaksPlaintext = storedText.includes(secretValue)
  const wrongKeyRejected = await rejectsWrongKey(entities)

  if (leaksPlaintext) {
    throw new Error("encrypted example leaked plaintext into stored files")
  }
  if (!wrongKeyRejected) {
    throw new Error("encrypted example did not reject a wrong key")
  }

  const summary = {
    example: "api-encrypted-reopen",
    leaksPlaintext,
    mode: "local-encrypted",
    reopenedRows: rows,
    status: "ok",
    wrongKeyRejected,
  }
  process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`)
} finally {
  await rm(root, { force: true, recursive: true })
}

async function rejectsWrongKey(entities) {
  try {
    await createGitDbDataSource({
      entities,
      store: new LocalEncryptedStore({ cipher: createAesGcmCipher(wrongKey), root }),
      synchronize: false,
    })
    return false
  } catch (error) {
    if (error instanceof Error) {
      return true
    }
    throw error
  }
}

async function readTree(path) {
  const entries = await readdir(path, { withFileTypes: true })
  const chunks = []
  for (const entry of entries) {
    const child = join(path, entry.name)
    if (entry.isDirectory()) {
      chunks.push(await readTree(child))
      continue
    }
    if (entry.isFile()) {
      chunks.push(await readFile(child, "utf8"))
    }
  }
  return chunks.join("\n")
}
