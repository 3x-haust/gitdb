import { describe, expect, it } from "vitest"
import {
  parsePlaintextManifest,
  parsePlaintextMutation,
  parseVisibleDatabaseSnapshot,
  parseVisibleTableRows,
  parseVisibleTableSchema,
  segmentIdForSequence,
  stringifyPlaintext,
} from "../src/storage/plaintext-codec.js"

describe("plaintext codec", () => {
  it("round-trips readable manifest and mutation payloads", () => {
    // Given: public plaintext JSON payloads from a local store.
    const manifest = stringifyPlaintext({
      createdAt: "2026-06-14T00:00:00.000Z",
      logSegments: ["00000000000000000001"],
      sequence: 1,
      updatedAt: "2026-06-14T00:00:00.000Z",
      version: 1,
    })
    const mutation = stringifyPlaintext({
      at: "2026-06-14T00:00:00.000Z",
      sequence: 1,
      sql: "INSERT INTO people VALUES ('p1', 'Lin')",
    })

    // When: the codec parses the durable files.
    const parsedManifest = parsePlaintextManifest(manifest)
    const parsedMutation = parsePlaintextMutation(mutation)

    // Then: branded segment ids and SQL text are preserved.
    expect(parsedManifest.logSegments).toEqual(["00000000000000000001"])
    expect(parsedMutation.sql).toBe("INSERT INTO people VALUES ('p1', 'Lin')")
  })

  it("parses visible table files and optional snapshot checkpoints", () => {
    // Given: public table dashboard files.
    const schema = '{ "name": "people", "columns": ["id", "name"] }'
    const rows = '[{ "id": "p1", "name": "Lin" }]'
    const snapshot =
      '{ "sequence": 7, "tables": [{ "name": "people", "columns": ["id"], "rows": [] }] }'

    // When: each public file is parsed.
    const parsedSchema = parseVisibleTableSchema(schema)
    const parsedRows = parseVisibleTableRows(rows)
    const parsedSnapshot = parseVisibleDatabaseSnapshot(snapshot)

    // Then: schema, rows, and checkpoint sequence remain distinct concepts.
    expect(parsedSchema).toEqual({ columns: ["id", "name"], name: "people" })
    expect(parsedRows).toEqual([{ id: "p1", name: "Lin" }])
    expect(parsedSnapshot.sequence).toBe(7)
  })

  it("formats mutation segment ids with fixed-width ordering", () => {
    // Given: mutation sequence numbers are the WAL ordering key.
    const sequence = 42

    // When: the sequence is converted to a segment id.
    const segment = segmentIdForSequence(sequence)

    // Then: lexical ordering matches numeric ordering.
    expect(segment).toBe("00000000000000000042")
  })
})
