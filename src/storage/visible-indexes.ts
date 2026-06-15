import type { JsonPrimitive, VisibleTableSnapshot } from "../types.js"

export type VisibleTableIndexArtifact = {
  readonly columns: Readonly<Record<string, Readonly<Record<string, readonly number[]>>>>
  readonly rowCount: number
  readonly version: 1
}

export function visibleTableIndexArtifact(table: VisibleTableSnapshot): VisibleTableIndexArtifact {
  const columns: Record<string, Record<string, number[]>> = {}
  for (const column of table.columns) {
    columns[column] = {}
  }
  table.rows.forEach((row, rowIndex) => {
    for (const column of table.columns) {
      const value = row[column]
      const values = columns[column]
      if (value === undefined || values === undefined) {
        continue
      }
      const key = artifactKey(value)
      const rows = values[key] ?? []
      rows.push(rowIndex)
      values[key] = rows
    }
  })
  return { columns, rowCount: table.rows.length, version: 1 }
}

function artifactKey(value: JsonPrimitive): string {
  if (value === null) {
    return "null:"
  }
  return `${typeof value}:${String(value)}`
}
