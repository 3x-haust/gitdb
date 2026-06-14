import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { GitDbStorageError } from "../src/errors.js"
import { GitDbEngine } from "../src/sql/engine.js"
import { LocalPlaintextStore } from "../src/storage/local-plaintext-store.js"
import { segmentId } from "../src/types.js"

describe("storage migration and recovery", () => {
  it("opens v1 stores and commits next write with v2 metadata", async () => {
    // Given: an existing manifest v1 store with one committed schema mutation.
    const root = await mkdtemp(join(tmpdir(), "gitdb-migrate-v1-"))
    await writeV1Fixture(root, [
      {
        at: "2026-06-14T00:00:00.000Z",
        sequence: 1,
        sql: "CREATE TABLE accounts (id STRING, balance INT)",
      },
    ])

    // When: the engine opens the v1 store and commits the next mutation.
    const engine = await GitDbEngine.open({ store: new LocalPlaintextStore({ root }) })
    await engine.execute("INSERT INTO accounts VALUES ('a1', 10)")

    // Then: the manifest is upgraded only after the successful commit.
    const rows = await engine.execute("SELECT id, balance FROM accounts")
    const manifest = JSON.parse(await readFile(join(root, "gitdb/v1/manifest.json"), "utf8"))
    expect(rows.rows).toEqual([{ balance: 10, id: "a1" }])
    expect(manifest.version).toBe(2)
    expect(manifest.metadata).toMatchObject({ migratedFrom: 1, storageEngine: "gitdb" })
  })

  it("throws storage error with path context for corrupted manifest", async () => {
    // Given: a local store whose manifest file is not valid JSON.
    const root = await mkdtemp(join(tmpdir(), "gitdb-corrupt-manifest-"))
    await mkdir(join(root, "gitdb/v1"), { recursive: true })
    await writeFile(join(root, "gitdb/v1/manifest.json"), "{ not json", "utf8")

    // When/Then: opening does not silently treat corruption as an empty database.
    await expect(GitDbEngine.open({ store: new LocalPlaintextStore({ root }) })).rejects.toThrow(
      GitDbStorageError,
    )
    await expect(GitDbEngine.open({ store: new LocalPlaintextStore({ root }) })).rejects.toThrow(
      "manifest.json",
    )
  })

  it("ignores orphan unmanifested mutation segments on reopen", async () => {
    // Given: a committed v1 manifest plus an extra log segment not listed by the manifest.
    const root = await mkdtemp(join(tmpdir(), "gitdb-orphan-log-"))
    await writeV1Fixture(root, [
      {
        at: "2026-06-14T00:00:00.000Z",
        sequence: 1,
        sql: "CREATE TABLE accounts (id STRING, balance INT)",
      },
    ])
    await writeMutation(root, {
      at: "2026-06-14T00:00:01.000Z",
      sequence: 2,
      sql: "INSERT INTO accounts VALUES ('orphan', 999)",
    })

    // When: the engine reopens and commits a valid row.
    const engine = await GitDbEngine.open({ store: new LocalPlaintextStore({ root }) })
    await engine.execute("INSERT INTO accounts VALUES ('a1', 10)")
    const reopened = await GitDbEngine.open({ store: new LocalPlaintextStore({ root }) })

    // Then: the unmanifested segment is ignored and never becomes visible.
    const rows = await reopened.execute("SELECT id, balance FROM accounts ORDER BY id")
    expect(rows.rows).toEqual([{ balance: 10, id: "a1" }])
  })

  it("replays manifest logs instead of stale visible snapshot checkpoints", async () => {
    // Given: a manifest sequence ahead of a stale visible snapshot checkpoint.
    const root = await mkdtemp(join(tmpdir(), "gitdb-stale-snapshot-"))
    await writeV1Fixture(root, [
      {
        at: "2026-06-14T00:00:00.000Z",
        sequence: 1,
        sql: "CREATE TABLE accounts (id STRING, balance INT)",
      },
      {
        at: "2026-06-14T00:00:01.000Z",
        sequence: 2,
        sql: "INSERT INTO accounts VALUES ('a1', 10)",
      },
    ])
    const store = new LocalPlaintextStore({ root })
    await store.writeVisibleSnapshot({
      sequence: 1,
      tables: [{ columns: ["id", "balance"], name: "accounts", rows: [] }],
    })

    // When: the engine opens the store.
    const engine = await GitDbEngine.open({ store })

    // Then: manifest replay wins over the stale checkpoint.
    const rows = await engine.execute("SELECT id, balance FROM accounts")
    expect(rows.rows).toEqual([{ balance: 10, id: "a1" }])
  })
})

type FixtureMutation = {
  readonly at: string
  readonly sequence: number
  readonly sql: string
}

async function writeV1Fixture(root: string, mutations: readonly FixtureMutation[]): Promise<void> {
  await mkdir(join(root, "gitdb/v1/log"), { recursive: true })
  for (const mutation of mutations) {
    await writeMutation(root, mutation)
  }
  const last = mutations[mutations.length - 1]
  await writeFile(
    join(root, "gitdb/v1/manifest.json"),
    JSON.stringify(
      {
        createdAt: mutations[0]?.at ?? "2026-06-14T00:00:00.000Z",
        logSegments: mutations.map((mutation) => segmentIdForFixture(mutation.sequence)),
        sequence: last?.sequence ?? 0,
        updatedAt: last?.at ?? "2026-06-14T00:00:00.000Z",
        version: 1,
      },
      null,
      2,
    ),
    "utf8",
  )
}

async function writeMutation(root: string, mutation: FixtureMutation): Promise<void> {
  await mkdir(join(root, "gitdb/v1/log"), { recursive: true })
  await writeFile(
    join(root, "gitdb/v1/log", `${segmentIdForFixture(mutation.sequence)}.json`),
    JSON.stringify(mutation, null, 2),
    "utf8",
  )
}

function segmentIdForFixture(sequence: number) {
  return segmentId(sequence.toString().padStart(20, "0"))
}
