import { mkdtemp, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { z } from "zod"
import { defineTable, GitDb } from "../src/gitdb/index.js"
import { GitDbEngine } from "../src/sql/engine.js"
import { LocalPlaintextStore } from "../src/storage/local-plaintext-store.js"

const PersonRow = z.object({
  id: z.string(),
  name: z.string(),
  team_id: z.string(),
})

type Person = z.infer<typeof PersonRow>

const PersonTable = defineTable<Person>({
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

describe("index runtime", () => {
  it("uses primary and secondary indexes for equality lookup", async () => {
    // Given: a table has rows addressable by primary key and secondary equality metadata.
    const root = await mkdtemp(join(tmpdir(), "gitdb-index-runtime-"))
    const store = new LocalPlaintextStore({ root })
    const engine = await GitDbEngine.open({ store })
    const db = new GitDb(engine)
    await db.createTable(PersonTable)
    const people = db.table(PersonTable)
    await people.insertMany(peopleRows(40))
    const before = engine.getIndexStats()

    // When: table select emits simple equality SELECT statements.
    const byPrimary = await people.select({ id: "p7" })
    const bySecondary = await people.select({ team_id: "storage" })

    // Then: both lookups use rebuilt equality indexes and match scan semantics.
    expect(byPrimary).toEqual([{ id: "p7", name: "Person 7", team_id: "runtime" }])
    expect(bySecondary).toHaveLength(20)
    expect(bySecondary[0]).toEqual({ id: "p0", name: "Person 0", team_id: "storage" })
    expect(engine.getIndexStats()).toMatchObject({
      indexedRows: 40,
      lookupHits: before.lookupHits + 2,
    })
  })

  it("rebuilds stale indexes on reopen", async () => {
    // Given: plaintext index artifacts are stale compared with the committed snapshot rows.
    const root = await mkdtemp(join(tmpdir(), "gitdb-index-reopen-"))
    const first = await GitDb.open({
      store: new LocalPlaintextStore({ root }),
      syncSchema: true,
      tables: [PersonTable],
    })
    await first.table(PersonTable).insertMany(peopleRows(12))
    await writeFile(
      join(root, "gitdb/v1/people/indexes.json"),
      JSON.stringify({ columns: {}, rowCount: 0, version: 1 }),
      "utf8",
    )

    // When: the database reopens and runs the same equality lookup.
    const reopened = await GitDbEngine.open({ store: new LocalPlaintextStore({ root }) })
    const db = new GitDb(reopened)
    const people = db.table(PersonTable)
    const storagePeople = await people.select({ team_id: "storage" })

    // Then: stale index files are ignored and indexes rebuild from snapshot/log state.
    expect(storagePeople).toHaveLength(6)
    expect(storagePeople[0]).toEqual({ id: "p0", name: "Person 0", team_id: "storage" })
    expect(reopened.getIndexStats()).toMatchObject({
      indexedRows: 12,
      lookupHits: 1,
    })
  })
})

function peopleRows(count: number): readonly Person[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `p${index}`,
    name: `Person ${index}`,
    team_id: index % 2 === 0 ? "storage" : "runtime",
  }))
}
