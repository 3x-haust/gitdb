import { mkdtemp } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { createGitDbDataSource, defineEntity, type EntityDefinition } from "../src/orm/index.js"
import { LocalPlaintextStore } from "../src/storage/local-plaintext-store.js"
import { CountingBatchStore } from "./sql-engine-fixtures.js"

type Person = {
  readonly id: string
  readonly name: string
  readonly team_id: string
}

type LoosePerson = {
  readonly id: string
  readonly name: string | { readonly nested: boolean }
  readonly team_id: string
}

const PersonEntity = defineEntity<Person>({
  columns: {
    id: "STRING",
    name: "STRING",
    team_id: "STRING",
  },
  primaryKey: "id",
  tableName: "people",
})

const LoosePersonEntity = defineEntity<LoosePerson>({
  columns: {
    id: "STRING",
    name: "STRING",
    team_id: "STRING",
  },
  primaryKey: "id",
  tableName: "people",
})

describe("GitDB ORM", () => {
  it("rejects unsupported JSON column metadata", () => {
    // Given: entity metadata that claims a JSON column.
    const entity = {
      columns: {
        id: "STRING",
        metadata: "JSON",
      },
      primaryKey: "id",
      tableName: "people",
    } as unknown as EntityDefinition<{ readonly id: string; readonly metadata: string }>

    // When/Then: the ORM refuses a type it cannot persist faithfully yet.
    expect(() => defineEntity(entity)).toThrow()
  })

  it("validates secondary index metadata", () => {
    // Given: entity metadata with a declared equality-only secondary index.
    const indexed = defineEntity<Person>({
      columns: {
        id: "STRING",
        name: "STRING",
        team_id: "STRING",
      },
      indexes: [{ columns: ["team_id"], name: "people_team_id_idx" }],
      primaryKey: "id",
      tableName: "people",
    })

    // When/Then: valid index metadata is preserved for the later index runtime.
    expect(indexed.indexes).toEqual([{ columns: ["team_id"], name: "people_team_id_idx" }])
    expect(() =>
      defineEntity<Record<string, string>>({
        columns: {
          id: "STRING",
          name: "STRING",
          team_id: "STRING",
        },
        indexes: [{ columns: ["missing"], name: "people_missing_idx" }],
        primaryKey: "id",
        tableName: "people",
      }),
    ).toThrow("indexed column missing does not exist")
  })

  it("saves, finds, and deletes entities through a TypeORM-style repository", async () => {
    // Given: a GitDB data source synchronized from entity metadata.
    const root = await mkdtemp(join(tmpdir(), "gitdb-orm-"))
    const dataSource = await createGitDbDataSource({
      entities: [PersonEntity],
      store: new LocalPlaintextStore({ root }),
      synchronize: true,
    })
    const people = dataSource.getRepository(PersonEntity)

    // When: callers use repository methods instead of raw SQL.
    await people.save({ id: "p1", name: "Lin", team_id: "storage" })
    await people.save({ id: "p2", name: "Ada", team_id: "runtime" })
    const found = await people.find({ where: { team_id: "storage" } })
    const one = await people.findOne({ where: { id: "p2" } })
    await people.delete({ id: "p1" })

    // Then: the repository exposes typed CRUD ergonomics over the local runtime.
    await expect(people.find()).resolves.toEqual([{ id: "p2", name: "Ada", team_id: "runtime" }])
    expect(found).toEqual([{ id: "p1", name: "Lin", team_id: "storage" }])
    expect(one).toEqual({ id: "p2", name: "Ada", team_id: "runtime" })
  })

  it("inserts many entities in one repository transaction", async () => {
    // Given: a synchronized repository backed by a counting v2 store.
    const root = await mkdtemp(join(tmpdir(), "gitdb-orm-bulk-"))
    const store = new CountingBatchStore(new LocalPlaintextStore({ root }))
    const dataSource = await createGitDbDataSource({
      entities: [PersonEntity],
      store,
      synchronize: true,
    })
    const people = dataSource.getRepository(PersonEntity)
    store.resetCounts()

    // When: callers insert multiple rows through the repository bulk API.
    const result = await people.insertMany([
      { id: "p1", name: "Lin", team_id: "storage" },
      { id: "p2", name: "Ada", team_id: "runtime" },
    ])

    // Then: rows are visible and persistence used one engine batch boundary.
    expect(result).toEqual({ inserted: 2 })
    await expect(people.find()).resolves.toEqual([
      { id: "p1", name: "Lin", team_id: "storage" },
      { id: "p2", name: "Ada", team_id: "runtime" },
    ])
    expect(store.commitBatchCalls).toBe(1)
    expect(store.writeManifestCalls).toBeLessThanOrEqual(3)
  })

  it("treats empty and invalid bulk inserts as atomic repository operations", async () => {
    // Given: a synchronized repository with no rows.
    const root = await mkdtemp(join(tmpdir(), "gitdb-orm-bulk-invalid-"))
    const store = new CountingBatchStore(new LocalPlaintextStore({ root }))
    const dataSource = await createGitDbDataSource({
      entities: [PersonEntity],
      store,
      synchronize: true,
    })
    const people = dataSource.getRepository(PersonEntity)
    const loosePeople = dataSource.getRepository(LoosePersonEntity)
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
    ).rejects.toThrow("entity value for name")
    await expect(people.find()).resolves.toEqual([])
  })

  it("saves many entities with upsert semantics in one repository transaction", async () => {
    // Given: existing rows and a counting store.
    const root = await mkdtemp(join(tmpdir(), "gitdb-orm-save-many-"))
    const store = new CountingBatchStore(new LocalPlaintextStore({ root }))
    const dataSource = await createGitDbDataSource({
      entities: [PersonEntity],
      store,
      synchronize: true,
    })
    const people = dataSource.getRepository(PersonEntity)
    await people.insertMany([{ id: "p1", name: "Lin", team_id: "storage" }])
    const updates = Array.from({ length: 250 }, (_, index) => ({
      id: `p${index + 1}`,
      name: `Person ${index + 1}`,
      team_id: index % 2 === 0 ? "storage" : "runtime",
    }))
    store.resetCounts()

    // When: saveMany mixes overwrite and insert rows.
    const result = await people.saveMany(updates)

    // Then: saveMany preserves save() overwrite semantics inside one batch.
    const rows = await dataSource.query("SELECT * FROM people WHERE id = 'p1'")
    expect(result).toEqual({ saved: 250 })
    expect(rows).toEqual([{ id: "p1", name: "Person 1", team_id: "storage" }])
    expect(store.commitBatchCalls).toBe(1)
    expect(store.writeManifestCalls).toBeLessThanOrEqual(3)
  })
})
