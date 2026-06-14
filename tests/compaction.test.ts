import { mkdtemp, readdir } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { describe, expect, it } from "vitest"
import { GitDbEngine } from "../src/sql/engine.js"
import { LocalPlaintextStore } from "../src/storage/local-plaintext-store.js"
import type { GitDbManifest, VisibleDatabaseSnapshot } from "../src/types.js"

describe("log compaction", () => {
  it("does not lose committed rows across compaction crash points", async () => {
    // Given: a committed plaintext database with replayable mutation segments.
    const root = await mkdtemp(join(tmpdir(), "gitdb-compaction-crash-"))
    await writePeople(root, 6)
    const store = new LocalPlaintextStore({ root })
    const manifest = await requiredManifest(store)
    expect(manifest.logSegments.length).toBeGreaterThan(0)

    // When/Then: a crash before checkpoint leaves the old manifest/log usable.
    await expect(selectPeople(root)).resolves.toHaveLength(6)

    // When/Then: a crash after checkpoint but before manifest update is still usable.
    await store.writeVisibleSnapshot(peopleSnapshot(manifest.sequence, 6))
    await expect(selectPeople(root)).resolves.toHaveLength(6)

    // When/Then: a crash after manifest advance but before log deletion reopens from checkpoint.
    await store.writeManifest({ ...manifest, logSegments: [] })
    expect(await logFileNames(root)).toHaveLength(manifest.logSegments.length)
    await expect(selectPeople(root)).resolves.toHaveLength(6)

    // When/Then: completed compaction preserves rows and removes obsolete logs.
    const compactRoot = await mkdtemp(join(tmpdir(), "gitdb-compaction-complete-"))
    const engine = await writePeople(compactRoot, 6)
    const result = await engine.compact()
    expect(result.deletedSegments.length).toBeGreaterThan(0)
    await expect(logFileNames(compactRoot)).resolves.toHaveLength(0)
    await expect(selectPeople(compactRoot)).resolves.toHaveLength(6)
  })

  it("reopens with fewer log segments after compaction", async () => {
    // Given: a database whose manifest points at multiple mutation segments.
    const root = await mkdtemp(join(tmpdir(), "gitdb-compaction-reopen-"))
    const engine = await writePeople(root, 10)
    const before = await requiredManifest(new LocalPlaintextStore({ root }))

    // When: committed logs are compacted behind a visible checkpoint.
    const result = await engine.compact()
    const after = await requiredManifest(new LocalPlaintextStore({ root }))

    // Then: manifest replay work drops while rows survive reopen.
    expect(before.logSegments.length).toBeGreaterThan(after.logSegments.length)
    expect(after.logSegments).toHaveLength(0)
    expect(result.manifest.logSegments).toHaveLength(0)
    await expect(selectPeople(root)).resolves.toHaveLength(10)
  })
})

async function writePeople(root: string, count: number): Promise<GitDbEngine> {
  const engine = await GitDbEngine.open({ store: new LocalPlaintextStore({ root }) })
  await engine.execute("CREATE TABLE people (id STRING, name STRING)")
  for (let index = 0; index < count; index += 1) {
    await engine.execute(`INSERT INTO people VALUES ('p${index}', 'Person ${index}')`)
  }
  return engine
}

async function selectPeople(root: string): Promise<readonly unknown[]> {
  const engine = await GitDbEngine.open({ store: new LocalPlaintextStore({ root }) })
  return (await engine.execute("SELECT * FROM people")).rows
}

async function requiredManifest(store: LocalPlaintextStore): Promise<GitDbManifest> {
  const manifest = await store.readManifest()
  if (manifest === null) {
    throw new TypeError("expected manifest")
  }
  return manifest
}

async function logFileNames(root: string): Promise<readonly string[]> {
  try {
    return await readdir(join(root, "gitdb/v1/log"))
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return []
    }
    throw error
  }
}

function peopleSnapshot(sequence: number, count: number): VisibleDatabaseSnapshot {
  return {
    sequence,
    tables: [
      {
        columns: ["id", "name"],
        name: "people",
        rows: Array.from({ length: count }, (_, index) => ({
          id: `p${index}`,
          name: `Person ${index}`,
        })),
      },
    ],
  }
}
