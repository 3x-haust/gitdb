import { mkdtemp, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { createGitDbDataSource, defineEntity, GitDbDataSource } from "../src/orm/index.js"
import { GitDbEngine } from "../src/sql/engine.js"
import { LocalPlaintextStore } from "../src/storage/local-plaintext-store.js"

type Person = {
  readonly id: string
  readonly name: string
  readonly team_id: string
}

const PersonEntity = defineEntity<Person>({
  columns: {
    id: "STRING",
    name: "STRING",
    team_id: "STRING",
  },
  indexes: [{ columns: ["team_id"], name: "people_team_id_idx" }],
  primaryKey: "id",
  tableName: "people",
})

describe("index runtime", () => {
  it("uses primary and secondary indexes for equality lookup", async () => {
    // Given: a repository has rows addressable by primary key and secondary equality metadata.
    const root = await mkdtemp(join(tmpdir(), "gitdb-index-runtime-"))
    const store = new LocalPlaintextStore({ root })
    const engine = await GitDbEngine.open({ store })
    const dataSource = new GitDbDataSource(engine)
    await dataSource.synchronize(PersonEntity)
    const people = dataSource.getRepository(PersonEntity)
    await people.insertMany(peopleRows(40))
    const before = engine.getIndexStats()

    // When: repository find emits simple equality SELECT statements.
    const byPrimary = await people.find({ where: { id: "p7" } })
    const bySecondary = await people.find({ where: { team_id: "storage" } })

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
    const first = await createGitDbDataSource({
      entities: [PersonEntity],
      store: new LocalPlaintextStore({ root }),
      synchronize: true,
    })
    await first.getRepository(PersonEntity).insertMany(peopleRows(12))
    await writeFile(
      join(root, "gitdb/v1/people/indexes.json"),
      JSON.stringify({ columns: {}, rowCount: 0, version: 1 }),
      "utf8",
    )

    // When: the database reopens and runs the same equality lookup.
    const reopened = await GitDbEngine.open({ store: new LocalPlaintextStore({ root }) })
    const dataSource = new GitDbDataSource(reopened)
    const people = dataSource.getRepository(PersonEntity)
    const storagePeople = await people.find({ where: { team_id: "storage" } })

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
