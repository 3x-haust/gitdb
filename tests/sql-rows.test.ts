import { describe, expect, it } from "vitest"
import { primitiveToWire, sqlLiteral, toRows } from "../src/sql/rows.js"

describe("SQL row helpers", () => {
  it("parses engine rows into primitive SQL rows", () => {
    // Given: alasql returns an array of primitive row objects.
    const value = [
      { active: true, id: "p1", score: 7 },
      { active: false, id: "p2", score: null },
    ]

    // When: GitDB converts the unknown engine response.
    const rows = toRows(value)

    // Then: the public row shape is preserved.
    expect(rows).toEqual(value)
  })

  it("rejects nested row values that cannot be represented as SQL primitives", () => {
    // Given: an engine response contains a nested object value.
    const value = [{ id: "p1", metadata: { nested: true } }]

    // When/Then: row parsing fails at the boundary.
    expect(() => toRows(value)).toThrow()
  })

  it("formats wire values and SQL literals without leaking invalid numbers", () => {
    // Given: values move through CLI wire output and SQL statement generation.
    const values = [
      primitiveToWire(null),
      primitiveToWire(true),
      sqlLiteral("Ada's team"),
      sqlLiteral(Number.NaN),
    ]

    // When/Then: nulls, booleans, quotes, and invalid numbers use safe representations.
    expect(values).toEqual([null, "true", "'Ada''s team'", "NULL"])
  })
})
