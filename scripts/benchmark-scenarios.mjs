import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createAesGcmCipher } from "../dist/src/crypto/aes-gcm.js"
import { GitHubPlaintextStore } from "../dist/src/github/github-plaintext-store.js"
import { createGitDbDataSource, defineEntity } from "../dist/src/orm/index.js"
import { GitDbEngine } from "../dist/src/sql/engine.js"
import { LocalEncryptedStore } from "../dist/src/storage/local-encrypted-store.js"
import { LocalPlaintextStore } from "../dist/src/storage/local-plaintext-store.js"
import { requiredEnv, result, time } from "./benchmark-utils.mjs"

const Team = defineEntity({
  columns: { id: "STRING", name: "STRING" },
  primaryKey: "id",
  tableName: "teams",
})

const Person = defineEntity({
  columns: { id: "STRING", name: "STRING", team_id: "STRING" },
  indexes: [{ columns: ["team_id"], name: "people_team_id_idx" }],
  primaryKey: "id",
  tableName: "people",
})

export async function benchEngine({ encrypted = false, rows, snapshotPolicy }) {
  return await withRoot("gitdb-bench-", async (root) => {
    const store = encrypted ? encryptedStore(root) : new LocalPlaintextStore({ root })
    const engine = await GitDbEngine.open({ snapshotPolicy, store })
    await createTables(engine)
    const writeMs = await time(async () => insertRowsInTransaction(engine, rows))
    const queryMs = await time(async () => assertJoin(engine, rows))
    const reopenMs = await time(async () => {
      const reopened = await GitDbEngine.open({ snapshotPolicy, store })
      await assertJoin(reopened, rows)
    })
    return result(
      encrypted ? "local encrypted transaction batch" : "local plaintext transaction batch",
      rows,
      writeMs,
      queryMs,
      reopenMs,
    )
  })
}

export async function benchOrmSaveSingle(options) {
  return await benchOrmWrite({
    label: "orm save() single transactions",
    options,
    write: async ({ people, rows }) => {
      for (const row of peopleRows(rows)) {
        await people.save(row)
      }
    },
  })
}

export async function benchOrmInsertSingle(options) {
  return await benchOrmWrite({
    label: "orm insert() single transactions",
    options,
    write: async ({ people, rows }) => {
      for (const row of peopleRows(rows)) {
        await people.insert(row)
      }
    },
  })
}

export async function benchOrmInsertMany(options) {
  return await benchOrmWrite({
    label: "orm insertMany bulk transaction",
    options,
    write: async ({ people, rows }) => {
      await people.insertMany(peopleRows(rows))
    },
  })
}

export async function benchOrmSaveMany(options) {
  return await benchOrmWrite({
    label: "orm saveMany bulk transaction",
    options,
    write: async ({ people, rows }) => {
      await people.saveMany(peopleRows(rows))
    },
  })
}

export async function benchOrmIndexedLookup(options) {
  return await benchOrmWrite({
    label: "orm indexed equality lookup",
    options,
    write: async ({ people, rows }) => {
      await people.insertMany(peopleRows(rows))
    },
  })
}

export async function benchReopen({ rows, snapshotPolicy }) {
  return await withRoot("gitdb-reopen-bench-", async (root) => {
    const store = new LocalPlaintextStore({ root })
    const engine = await GitDbEngine.open({ snapshotPolicy, store })
    await createTables(engine)
    const writeMs = await time(async () => insertRowsInTransaction(engine, rows))
    const queryMs = await time(async () => assertJoin(engine, rows))
    const reopenMs = await time(async () => {
      const reopened = await GitDbEngine.open({ snapshotPolicy, store })
      await assertJoin(reopened, rows)
    })
    return result("local plaintext reopen checkpoint", rows, writeMs, queryMs, reopenMs)
  })
}

export async function benchCompaction({ rows, snapshotPolicy }) {
  return await withRoot("gitdb-compaction-bench-", async (root) => {
    const store = new LocalPlaintextStore({ root })
    const engine = await GitDbEngine.open({ snapshotPolicy, store })
    await createTables(engine)
    await insertRowsInTransaction(engine, rows)
    const compactMs = await time(async () => {
      const compacted = await engine.compact()
      if (compacted.manifest.logSegments.length !== 0) {
        throw new Error("expected compaction to clear manifest log segments")
      }
    })
    const queryMs = await time(async () => assertJoin(engine, rows))
    const reopenMs = await time(async () => {
      const reopened = await GitDbEngine.open({ snapshotPolicy, store })
      await assertJoin(reopened, rows)
    })
    return result("local plaintext compaction", rows, compactMs, queryMs, reopenMs)
  })
}

export async function benchGitHubPlaintext(rowCount) {
  const token = requiredEnv("GITDB_GITHUB_TOKEN")
  const owner = requiredEnv("GITDB_GITHUB_OWNER")
  const repo = requiredEnv("GITDB_GITHUB_REPO")
  const branch = process.env.GITDB_GITHUB_BRANCH ?? "main"
  const stamp = new Date().toISOString().replaceAll(/[:.]/g, "-")
  const prefix = process.env.GITDB_BENCH_GITHUB_PREFIX ?? `gitdb/bench-${stamp}`
  const store = new GitHubPlaintextStore({ branch, owner, prefix, repo, token })
  const engine = await GitDbEngine.open({ store })
  await createTables(engine)
  const writeMs = await time(async () => insertRowsInTransaction(engine, rowCount))
  const queryMs = await time(async () => assertJoin(engine, rowCount))
  const reopenMs = await time(async () => {
    const reopened = await GitDbEngine.open({ store })
    await assertJoin(reopened, rowCount)
  })
  return result(`github plaintext tree commits (${prefix})`, rowCount, writeMs, queryMs, reopenMs)
}

async function benchOrmWrite({ label, options, write }) {
  return await withRoot("gitdb-orm-bench-", async (root) => {
    const dataSource = await ormDataSource(root, options.snapshotPolicy, true)
    const people = dataSource.getRepository(Person)
    const writeMs = await time(async () => write({ people, rows: options.rows }))
    const queryMs = await time(async () => assertIndexedLookup(people))
    const reopenMs = await time(async () => {
      const reopened = await ormDataSource(root, options.snapshotPolicy, false)
      await assertOrmJoin(reopened, options.rows)
    })
    return result(label, options.rows, writeMs, queryMs, reopenMs)
  })
}

async function ormDataSource(root, snapshotPolicy, synchronize) {
  const dataSource = await createGitDbDataSource({
    entities: [Team, Person],
    snapshotPolicy,
    store: new LocalPlaintextStore({ root }),
    synchronize,
  })
  if (synchronize) {
    await seedTeams(dataSource.getRepository(Team))
  }
  return dataSource
}

async function seedTeams(teams) {
  await teams.insertMany(
    Array.from({ length: 10 }, (_, index) => ({ id: `t${index}`, name: `Team ${index}` })),
  )
}

async function createTables(target) {
  await execute(target, "CREATE TABLE teams (id STRING, name STRING)")
  await execute(target, "CREATE TABLE people (id STRING, name STRING, team_id STRING)")
  for (let index = 0; index < 10; index += 1) {
    await execute(target, `INSERT INTO teams VALUES ('t${index}', 'Team ${index}')`)
  }
}

async function insertRows(target, rowCount) {
  for (let index = 0; index < rowCount; index += 1) {
    await execute(
      target,
      `INSERT INTO people VALUES ('p${index}', 'Person ${index}', 't${index % 10}')`,
    )
  }
}

async function insertRowsInTransaction(engine, rowCount) {
  await engine.transaction(async (transaction) => {
    await insertRows(transaction, rowCount)
  })
}

function peopleRows(rowCount) {
  return Array.from({ length: rowCount }, (_, index) => ({
    id: `p${index}`,
    name: `Person ${index}`,
    team_id: `t${index % 10}`,
  }))
}

async function assertIndexedLookup(people) {
  const rows = await people.find({ where: { team_id: "t1" } })
  if (rows.length === 0 || rows.some((row) => row.team_id !== "t1")) {
    throw new Error("indexed lookup returned unexpected rows")
  }
}

async function assertOrmJoin(dataSource, rowCount) {
  const rows = await dataSource.query(
    "SELECT people.name AS person, teams.name AS team FROM people JOIN teams ON people.team_id = teams.id ORDER BY people.name",
  )
  if (rows.length !== rowCount) {
    throw new Error(`expected ${rowCount} joined rows, got ${rows.length}`)
  }
}

async function assertJoin(target, rowCount) {
  const response = await execute(
    target,
    "SELECT people.name AS person, teams.name AS team FROM people JOIN teams ON people.team_id = teams.id ORDER BY people.name",
  )
  const count = Array.isArray(response.rows) ? response.rows.length : response.rowCount
  if (count !== rowCount) {
    throw new Error(`expected ${rowCount} joined rows, got ${count}`)
  }
}

async function execute(target, sql) {
  if ("execute" in target) {
    return await target.execute(sql)
  }
  return await target.query(sql)
}

async function withRoot(prefix, work) {
  const root = await mkdtemp(join(tmpdir(), prefix))
  try {
    return await work(root)
  } finally {
    await rm(root, { force: true, recursive: true })
  }
}

function encryptedStore(root) {
  return new LocalEncryptedStore({
    cipher: createAesGcmCipher(Buffer.alloc(32, 7).toString("base64url")),
    root,
  })
}
