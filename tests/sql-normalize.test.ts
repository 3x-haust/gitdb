import { describe, expect, it } from "vitest"
import {
  commandTag,
  isMutation,
  isTransactionControl,
  normalizeGitDbSql,
} from "../src/sql/normalize.js"

describe("SQL normalization", () => {
  it("maps common PostgreSQL-style column types to the local engine dialect", () => {
    // Given: user SQL copied from a PostgreSQL-flavored schema.
    const sql =
      'CREATE TABLE "events" (id SERIAL, title VARCHAR(255), active BOOLEAN, at TIMESTAMPTZ, payload JSONB)'

    // When: GitDB normalizes the statement for its local engine.
    const normalized = normalizeGitDbSql(sql)

    // Then: dialect-specific types become the engine's supported types.
    expect(normalized).toBe(
      "CREATE TABLE events (id INT, title STRING, active BOOL, at STRING, payload JSON)",
    )
  })

  it("returns command tags for mutation and transaction statements", () => {
    // Given: SQL statements have already executed with known row counts.
    const statements = [
      commandTag("insert into people values ('p1')", 1),
      commandTag("update people set name = 'Ada'", 3),
      commandTag("rollback", 0),
    ]

    // When/Then: command tags follow the familiar database response shape.
    expect(statements).toEqual(["INSERT 0 1", "UPDATE 3", "ROLLBACK"])
  })

  it("classifies mutations and transaction controls separately", () => {
    // Given: the engine decides persistence from statement class.
    const createTable = "CREATE TABLE people (id STRING)"
    const begin = "BEGIN"
    const select = "SELECT * FROM people"

    // When/Then: mutation and transaction controls do not overlap.
    expect(isMutation(createTable)).toBe(true)
    expect(isTransactionControl(begin)).toBe(true)
    expect(isMutation(select)).toBe(false)
    expect(isTransactionControl(createTable)).toBe(false)
  })
})
