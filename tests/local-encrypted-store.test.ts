import { mkdtemp, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { createAesGcmCipher } from "../src/crypto/aes-gcm.js"
import { GitDbStorageError } from "../src/errors.js"
import { LocalEncryptedStore } from "../src/storage/local-encrypted-store.js"
import type { GitDbManifest, PersistedMutation } from "../src/types.js"
import { segmentId } from "../src/types.js"

const key = Buffer.alloc(32, 13).toString("base64url")

describe("LocalEncryptedStore", () => {
  const roots: string[] = []

  afterEach(async () => {
    // Given: encrypted store tests create isolated roots.
    const pending = roots.splice(0, roots.length)

    // When: the test finishes.
    await Promise.all(pending.map((root) => rm(root, { force: true, recursive: true })))

    // Then: no encrypted store state leaks between tests.
    expect(roots).toHaveLength(0)
  })

  it("persists manifest and mutation logs as opaque encrypted files", async () => {
    // Given: an encrypted store and one SQL mutation.
    const root = await mkdtemp(join(tmpdir(), "gitdb-local-enc-"))
    roots.push(root)
    const store = new LocalEncryptedStore({ cipher: createAesGcmCipher(key), root })
    const mutation: PersistedMutation = {
      at: "2026-06-14T00:00:00.000Z",
      sequence: 1,
      sql: "CREATE TABLE people (id STRING, name STRING)",
    }
    const manifest: GitDbManifest = {
      createdAt: mutation.at,
      logSegments: [segmentId("00000000000000000001")],
      sequence: 1,
      updatedAt: mutation.at,
      version: 1,
    }

    // When: mutation and manifest are written, then read back through the store.
    const segment = await store.appendMutation(mutation)
    await store.writeManifest(manifest)
    const reopenedManifest = await store.readManifest()
    const reopenedMutations = await store.readMutations([segment])

    // Then: public files are opaque while the store can decrypt its own state.
    const manifestPayload = await readFile(join(root, "gitdb/v1/manifest.enc"), "utf8")
    const logPayload = await readFile(join(root, "gitdb/v1/log/00000000000000000001.enc"), "utf8")
    expect(manifestPayload).not.toContain("people")
    expect(logPayload).not.toContain("CREATE TABLE")
    expect(reopenedManifest).toEqual(manifest)
    expect(reopenedMutations).toEqual([mutation])
  })

  it("does not expose table or row text after batch commit", async () => {
    // Given: an encrypted store with table and row mutations.
    const root = await mkdtemp(join(tmpdir(), "gitdb-local-enc-opaque-"))
    roots.push(root)
    const store = new LocalEncryptedStore({ cipher: createAesGcmCipher(key), root })
    const createTable: PersistedMutation = {
      at: "2026-06-14T00:00:00.000Z",
      sequence: 1,
      sql: "CREATE TABLE people (id STRING, name STRING)",
    }
    const insertRow: PersistedMutation = {
      at: "2026-06-14T00:00:01.000Z",
      sequence: 2,
      sql: "INSERT INTO people VALUES ('p1', 'Ada')",
    }
    const manifest: GitDbManifest = {
      createdAt: createTable.at,
      logSegments: [segmentId("00000000000000000001"), segmentId("00000000000000000002")],
      sequence: 2,
      updatedAt: insertRow.at,
      version: 1,
    }

    // When: the batch is committed through the local v2 store contract.
    await store.commitBatch({ manifest, mutations: [createTable, insertRow] })

    // Then: durable files do not reveal table names, SQL text, or row values.
    const payloads = await Promise.all([
      readFile(join(root, "gitdb/v1/manifest.enc"), "utf8"),
      readFile(join(root, "gitdb/v1/log/00000000000000000001.enc"), "utf8"),
      readFile(join(root, "gitdb/v1/log/00000000000000000002.enc"), "utf8"),
    ])
    for (const payload of payloads) {
      expect(payload).not.toContain("people")
      expect(payload).not.toContain("Ada")
      expect(payload).not.toContain("CREATE TABLE")
      expect(payload).not.toContain("INSERT INTO")
    }
    await expect(store.readMutations(manifest.logSegments)).resolves.toEqual([
      createTable,
      insertRow,
    ])
  })

  it("throws a storage error when a manifest references a missing segment", async () => {
    // Given: a store with no mutation files.
    const root = await mkdtemp(join(tmpdir(), "gitdb-local-enc-missing-"))
    roots.push(root)
    const store = new LocalEncryptedStore({ cipher: createAesGcmCipher(key), root })

    // When/Then: reading a missing segment is treated as storage corruption.
    await expect(store.readMutations([segmentId("00000000000000000009")])).rejects.toThrow(
      GitDbStorageError,
    )
  })

  it("does not expose table or row text in checkpoint files", async () => {
    // Given: an encrypted store receives row-bearing SQL and checkpoint metadata.
    const root = await mkdtemp(join(tmpdir(), "gitdb-local-enc-opaque-"))
    roots.push(root)
    const store = new LocalEncryptedStore({ cipher: createAesGcmCipher(key), root })
    const mutation: PersistedMutation = {
      at: "2026-06-14T00:00:00.000Z",
      sequence: 1,
      sql: "INSERT INTO people VALUES ('p1', 'Lin')",
    }

    // When: durable encrypted files are written.
    const segment = await store.appendMutation(mutation)
    await store.writeManifest({
      createdAt: mutation.at,
      logSegments: [segment],
      sequence: 1,
      updatedAt: mutation.at,
      version: 1,
    })
    await store.writeCheckpoint({ sequence: 1 })

    // Then: filenames reveal only storage roles and payloads stay opaque.
    const manifestPayload = await readFile(join(root, "gitdb/v1/manifest.enc"), "utf8")
    const logPayload = await readFile(join(root, "gitdb/v1/log/00000000000000000001.enc"), "utf8")
    const checkpointPayload = await readFile(join(root, "gitdb/v1/checkpoint.enc"), "utf8")
    const combinedPayload = `${manifestPayload}\n${logPayload}\n${checkpointPayload}`
    expect(combinedPayload).not.toContain("people")
    expect(combinedPayload).not.toContain("Lin")
    expect(combinedPayload).not.toContain("INSERT")
  })
})
