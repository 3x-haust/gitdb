import { mkdtemp } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { z } from "zod"
import { createAesGcmCipher } from "../src/crypto/aes-gcm.js"
import { defineTable, GitDb } from "../src/gitdb/index.js"
import { LocalEncryptedStore } from "../src/storage/local-encrypted-store.js"

const TeamRow = z.object({
  id: z.string(),
  name: z.string(),
})

const PersonRow = z.object({
  id: z.string(),
  name: z.string(),
  team_id: z.string(),
})

type Team = z.infer<typeof TeamRow>
type Person = z.infer<typeof PersonRow>

const TeamTable = defineTable<Team>({
  columns: {
    id: "STRING",
    name: "STRING",
  },
  name: "teams",
  primaryKey: "id",
  row: TeamRow,
})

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

describe("GitDB first-party runtime", () => {
  it("writes through tables, joins through the engine, and reopens encrypted state", async () => {
    // Given: a GitDB database backed by encrypted local storage.
    const root = await mkdtemp(join(tmpdir(), "gitdb-runtime-"))
    const key = Buffer.alloc(32, 3).toString("base64url")
    const cipher = createAesGcmCipher(key)
    const tables = [TeamTable, PersonTable]
    const db = await GitDb.open({
      store: new LocalEncryptedStore({ cipher, root }),
      syncSchema: true,
      tables,
    })

    // When: an app uses first-party table handles and SQL on the same runtime.
    await db.table(TeamTable).upsert({ id: "t1", name: "Storage" })
    await db.table(PersonTable).upsert({ id: "p1", name: "Lin", team_id: "t1" })
    const joined = await db.query(
      "SELECT people.name AS person, teams.name AS team FROM people JOIN teams ON people.team_id = teams.id",
    )
    const reopened = await GitDb.open({
      store: new LocalEncryptedStore({ cipher: createAesGcmCipher(key), root }),
      tables,
    })

    // Then: the runtime behaves as one database across table, query, and reopen paths.
    expect(joined).toEqual([{ person: "Lin", team: "Storage" }])
    await expect(reopened.table(PersonTable).select()).resolves.toEqual([
      { id: "p1", name: "Lin", team_id: "t1" },
    ])
  })

  it("bulk table writes survive encrypted reopen", async () => {
    // Given: encrypted local storage and synchronized tables.
    const root = await mkdtemp(join(tmpdir(), "gitdb-runtime-bulk-"))
    const key = Buffer.alloc(32, 17).toString("base64url")
    const cipher = createAesGcmCipher(key)
    const tables = [TeamTable, PersonTable]
    const db = await GitDb.open({
      store: new LocalEncryptedStore({ cipher, root }),
      syncSchema: true,
      tables,
    })

    // When: table handles use bulk APIs and the database reopens.
    await db.table(TeamTable).insertMany([
      { id: "t1", name: "Storage" },
      { id: "t2", name: "Runtime" },
    ])
    await db.table(PersonTable).upsertMany([
      { id: "p1", name: "Lin", team_id: "t1" },
      { id: "p2", name: "Ada", team_id: "t2" },
    ])
    const reopened = await GitDb.open({
      store: new LocalEncryptedStore({ cipher: createAesGcmCipher(key), root }),
      tables,
    })

    // Then: bulk-written rows survive encrypted replay.
    await expect(reopened.table(PersonTable).select()).resolves.toEqual([
      { id: "p1", name: "Lin", team_id: "t1" },
      { id: "p2", name: "Ada", team_id: "t2" },
    ])
  })
})
