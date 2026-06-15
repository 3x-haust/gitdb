import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { z } from "zod"
import { createAesGcmCipher } from "../dist/src/crypto/aes-gcm.js"
import { GitHubPlaintextStore } from "../dist/src/github/github-plaintext-store.js"
import { defineTable, GitDb } from "../dist/src/index.js"
import { GitDbEngine } from "../dist/src/sql/engine.js"
import { LocalEncryptedStore } from "../dist/src/storage/local-encrypted-store.js"
import { LocalPlaintextStore } from "../dist/src/storage/local-plaintext-store.js"
import { operationResult, requiredEnv, result, time } from "./benchmark-utils.mjs"

const TeamRow = z.object({
  id: z.string(),
  name: z.string(),
})

const PersonRow = z.object({
  id: z.string(),
  name: z.string(),
  team_id: z.string(),
})

const Team = defineTable({
  columns: { id: "STRING", name: "STRING" },
  name: "teams",
  primaryKey: "id",
  row: TeamRow,
})

const Person = defineTable({
  columns: { id: "STRING", name: "STRING", team_id: "STRING" },
  indexes: [{ columns: ["team_id"], name: "people_team_id_idx" }],
  name: "people",
  primaryKey: "id",
  row: PersonRow,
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

export async function benchOperationTimings({ encrypted = false, rows, snapshotPolicy }) {
  return await withRoot("gitdb-operation-bench-", async (root) => {
    const mode = encrypted ? "encrypted" : "plaintext"
    const store = encrypted ? encryptedStore(root) : new LocalPlaintextStore({ root })
    const engine = await GitDbEngine.open({ snapshotPolicy, store })
    await createTables(engine)

    const insertMs = await time(async () => insertRowsInTransaction(engine, rows))
    const selectedRows = countRowsForTeam(rows, 1)
    const selectMs = await time(async () => assertFilteredSelect(engine, selectedRows))
    const joinMs = await time(async () => assertJoin(engine, rows))
    const deletedRows = countRowsForTeam(rows, 9)
    const deleteMs = await time(async () => assertFilteredDelete(engine, deletedRows))

    return [
      operationRow(mode, "insert-batch", "insert rows in one transaction", rows, rows, insertMs),
      operationRow(mode, "select-filter", "select one team's rows", rows, selectedRows, selectMs),
      operationRow(mode, "join", "join people to teams", rows, rows, joinMs),
      operationRow(mode, "delete-filter", "delete one team's rows", rows, deletedRows, deleteMs),
    ]
  })
}

export async function benchTableUpsertSingle(options) {
  return await benchTableWrite({
    label: "table upsert() single transactions",
    options,
    write: async ({ people, rows }) => {
      for (const row of peopleRows(rows)) {
        await people.upsert(row)
      }
    },
  })
}

export async function benchTableInsertSingle(options) {
  return await benchTableWrite({
    label: "table insert() single transactions",
    options,
    write: async ({ people, rows }) => {
      for (const row of peopleRows(rows)) {
        await people.insert(row)
      }
    },
  })
}

export async function benchTableInsertMany(options) {
  return await benchTableWrite({
    label: "table insertMany bulk transaction",
    options,
    write: async ({ people, rows }) => {
      await people.insertMany(peopleRows(rows))
    },
  })
}

export async function benchTableUpsertMany(options) {
  return await benchTableWrite({
    label: "table upsertMany bulk transaction",
    options,
    write: async ({ people, rows }) => {
      await people.upsertMany(peopleRows(rows))
    },
  })
}

export async function benchTableIndexedLookup(options) {
  return await benchTableWrite({
    label: "table indexed equality lookup",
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

async function benchTableWrite({ label, options, write }) {
  return await withRoot("gitdb-table-bench-", async (root) => {
    const db = await tableDb(root, options.snapshotPolicy, true)
    const people = db.table(Person)
    const writeMs = await time(async () => write({ people, rows: options.rows }))
    const queryMs = await time(async () => assertIndexedLookup(people))
    const reopenMs = await time(async () => {
      const reopened = await tableDb(root, options.snapshotPolicy, false)
      await assertTableJoin(reopened, options.rows)
    })
    return result(label, options.rows, writeMs, queryMs, reopenMs)
  })
}

async function tableDb(root, snapshotPolicy, syncSchema) {
  const db = await GitDb.open({
    snapshotPolicy,
    store: new LocalPlaintextStore({ root }),
    syncSchema,
    tables: [Team, Person],
  })
  if (syncSchema) {
    await seedTeams(db.table(Team))
  }
  return db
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
  const rows = await people.select({ team_id: "t1" })
  if (rows.length === 0 || rows.some((row) => row.team_id !== "t1")) {
    throw new Error("indexed lookup returned unexpected rows")
  }
}

async function assertFilteredSelect(target, expectedRows) {
  const response = await execute(target, "SELECT * FROM people WHERE team_id = 't1'")
  const rows = Array.isArray(response.rows) ? response.rows : []
  if (rows.length !== expectedRows || rows.some((row) => row.team_id !== "t1")) {
    throw new Error("filtered select returned unexpected rows")
  }
}

async function assertFilteredDelete(target, expectedRows) {
  const response = await execute(target, "DELETE FROM people WHERE team_id = 't9'")
  if (response.rowCount !== expectedRows) {
    throw new Error(`expected ${expectedRows} deleted rows, got ${response.rowCount}`)
  }
}

async function assertTableJoin(db, rowCount) {
  const rows = await db.query(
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

function operationRow(mode, key, operation, rows, resultRows, timeMs) {
  return operationResult({
    key: `${mode}-${key}`,
    mode,
    operation,
    resultRows,
    rows,
    timeMs,
  })
}

function countRowsForTeam(rowCount, teamIndex) {
  if (rowCount <= teamIndex) {
    return 0
  }
  return Math.floor((rowCount - 1 - teamIndex) / 10) + 1
}
