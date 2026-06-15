import { mkdtemp } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { z } from "zod"
import { defineTable, GitDb } from "../src/gitdb/index.js"
import { LocalPlaintextStore } from "../src/storage/local-plaintext-store.js"
import { CountingBatchStore } from "./sql-engine-fixtures.js"

const PersonRow = z.object({
  id: z.string(),
  name: z.string(),
  team_id: z.string(),
})

const LoosePersonRow = z.object({
  id: z.string(),
  name: z.union([z.string(), z.object({ nested: z.boolean() })]),
  team_id: z.string(),
})

const StringRecordRow = z.record(z.string(), z.string())

type Person = z.infer<typeof PersonRow>
type LoosePerson = z.infer<typeof LoosePersonRow>

const PersonTable = defineTable<Person>({
  columns: {
    id: "STRING",
    name: "STRING",
    team_id: "STRING",
  },
  name: "people",
  primaryKey: "id",
  row: PersonRow,
})

const LoosePersonTable = defineTable<LoosePerson>({
  columns: {
    id: "STRING",
    name: "STRING",
    team_id: "STRING",
  },
  name: "people",
  primaryKey: "id",
  row: LoosePersonRow,
})

describe("GitDB table API", () => {
  it("validates table and secondary index metadata", () => {
    // Given: table metadata with a declared equality-only secondary index.
    const indexed = defineTable<Person>({
      columns: {
        id: "STRING",
        name: "STRING",
        team_id: "STRING",
      },
      indexes: [{ columns: ["team_id"], name: "people_team_id_idx" }],
      name: "people",
      primaryKey: "id",
      row: PersonRow,
    })

    // When/Then: valid index metadata is preserved for the local index runtime.
    expect(indexed.indexes).toEqual([{ columns: ["team_id"], name: "people_team_id_idx" }])
    expect(() =>
      defineTable<Record<string, string>>({
        columns: {
          id: "STRING",
          name: "STRING",
          team_id: "STRING",
        },
        indexes: [{ columns: ["missing"], name: "people_missing_idx" }],
        name: "people",
        primaryKey: "id",
        row: StringRecordRow,
      }),
    ).toThrow("indexed column missing does not exist")
  })

  it("inserts, selects, and deletes rows through a GitDB-native table handle", async () => {
    // Given: a GitDB database synchronized from table metadata.
    const root = await mkdtemp(join(tmpdir(), "gitdb-table-"))
    const db = await GitDb.open({
      store: new LocalPlaintextStore({ root }),
      syncSchema: true,
      tables: [PersonTable],
    })
    const people = db.table(PersonTable)

    // When: callers use table operations over the local runtime.
    await people.upsert({ id: "p1", name: "Lin", team_id: "storage" })
    await people.upsert({ id: "p2", name: "Ada", team_id: "runtime" })
    const found = await people.select({ team_id: "storage" })
    const one = await people.first({ id: "p2" })
    await people.deleteWhere({ id: "p1" })

    // Then: the table exposes RDB-like row operations without a repository layer.
    await expect(people.select()).resolves.toEqual([{ id: "p2", name: "Ada", team_id: "runtime" }])
    expect(found).toEqual([{ id: "p1", name: "Lin", team_id: "storage" }])
    expect(one).toEqual({ id: "p2", name: "Ada", team_id: "runtime" })
  })

  it("inserts many rows in one table transaction", async () => {
    // Given: a synchronized table backed by a counting v2 store.
    const root = await mkdtemp(join(tmpdir(), "gitdb-table-bulk-"))
    const store = new CountingBatchStore(new LocalPlaintextStore({ root }))
    const db = await GitDb.open({ store, syncSchema: true, tables: [PersonTable] })
    const people = db.table(PersonTable)
    store.resetCounts()

    // When: callers insert multiple rows through the table bulk API.
    const result = await people.insertMany([
      { id: "p1", name: "Lin", team_id: "storage" },
      { id: "p2", name: "Ada", team_id: "runtime" },
    ])

    // Then: rows are visible and persistence used one engine batch boundary.
    expect(result).toEqual({ inserted: 2 })
    await expect(people.select()).resolves.toEqual([
      { id: "p1", name: "Lin", team_id: "storage" },
      { id: "p2", name: "Ada", team_id: "runtime" },
    ])
    expect(store.commitBatchCalls).toBe(1)
    expect(store.writeManifestCalls).toBeLessThanOrEqual(3)
  })

  it("treats empty and invalid bulk inserts as atomic table operations", async () => {
    // Given: a synchronized table with no rows.
    const root = await mkdtemp(join(tmpdir(), "gitdb-table-bulk-invalid-"))
    const store = new CountingBatchStore(new LocalPlaintextStore({ root }))
    const db = await GitDb.open({ store, syncSchema: true, tables: [PersonTable] })
    const people = db.table(PersonTable)
    const loosePeople = db.table(LoosePersonTable)
    store.resetCounts()

    // When/Then: empty insertMany is a no-op and does not persist.
    await expect(people.insertMany([])).resolves.toEqual({ inserted: 0 })
    expect(store.commitBatchCalls).toBe(0)

    // When/Then: invalid rows reject and leave no partial rows visible.
    await expect(
      loosePeople.insertMany([
        { id: "p1", name: "Lin", team_id: "storage" },
        { id: "bad", name: { nested: true }, team_id: "runtime" },
      ]),
    ).rejects.toThrow("table value for name")
    await expect(people.select()).resolves.toEqual([])
  })

  it("upserts many rows in one table transaction", async () => {
    // Given: existing rows and a counting store.
    const root = await mkdtemp(join(tmpdir(), "gitdb-table-upsert-many-"))
    const store = new CountingBatchStore(new LocalPlaintextStore({ root }))
    const db = await GitDb.open({ store, syncSchema: true, tables: [PersonTable] })
    const people = db.table(PersonTable)
    await people.insertMany([{ id: "p1", name: "Lin", team_id: "storage" }])
    const updates = Array.from({ length: 100 }, (_, index) => ({
      id: `p${index + 1}`,
      name: `Person ${index + 1}`,
      team_id: index % 2 === 0 ? "storage" : "runtime",
    }))
    store.resetCounts()

    // When: upsertMany mixes overwrite and insert rows.
    const result = await people.upsertMany(updates)

    // Then: upsertMany preserves primary-key overwrite semantics inside one batch.
    const rows = await db.query("SELECT * FROM people WHERE id = 'p1'")
    expect(result).toEqual({ upserted: 100 })
    expect(rows).toEqual([{ id: "p1", name: "Person 1", team_id: "storage" }])
    expect(store.commitBatchCalls).toBe(1)
    expect(store.writeManifestCalls).toBeLessThanOrEqual(3)
  })
})
