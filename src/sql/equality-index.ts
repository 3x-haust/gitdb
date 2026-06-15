import type {
  JsonPrimitive,
  SqlRow,
  VisibleDatabaseSnapshot,
  VisibleTableSnapshot,
} from "../types.js"

export type EqualityIndexStats = {
  readonly indexedRows: number
  readonly lookupHits: number
  readonly rebuilds: number
}

type EqualityFilter = {
  readonly column: string
  readonly value: JsonPrimitive
}

type IndexedSelectQuery = {
  readonly filters: readonly EqualityFilter[]
  readonly tableName: string
}

type TableIndex = {
  readonly byColumn: ReadonlyMap<string, ReadonlyMap<string, readonly number[]>>
  readonly rows: readonly SqlRow[]
}

type LiteralParseResult =
  | { readonly kind: "invalid" }
  | { readonly kind: "value"; readonly value: JsonPrimitive }

const SELECT_PATTERN = /^SELECT\s+\*\s+FROM\s+([A-Za-z_][A-Za-z0-9_]*)(?:\s+WHERE\s+(.+))?\s*$/i

const CONDITION_PATTERN =
  /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(NULL|TRUE|FALSE|-?\d+(?:\.\d+)?|'(?:''|[^'])*')$/i

export class EqualityIndexRuntime {
  #indexedRows = 0
  #lookupHits = 0
  #rebuilds = 0
  #tables: ReadonlyMap<string, TableIndex> = new Map()

  rebuild(snapshot: VisibleDatabaseSnapshot): void {
    const tables = new Map<string, TableIndex>()
    let indexedRows = 0
    for (const table of snapshot.tables) {
      tables.set(table.name, tableIndex(table))
      indexedRows += table.rows.length
    }
    this.#tables = tables
    this.#indexedRows = indexedRows
    this.#rebuilds += 1
  }

  lookup(sql: string): readonly SqlRow[] | null {
    const query = parseIndexedSelect(sql)
    if (query === null || query.filters.length === 0) {
      return null
    }
    const table = this.#tables.get(query.tableName)
    if (table === undefined) {
      return null
    }
    const candidates = candidateRows(table, query.filters)
    if (candidates === null) {
      return null
    }
    this.#lookupHits += 1
    return candidates
      .map((rowIndex) => table.rows[rowIndex])
      .filter((row): row is SqlRow => row !== undefined && matchesFilters(row, query.filters))
  }

  stats(): EqualityIndexStats {
    return {
      indexedRows: this.#indexedRows,
      lookupHits: this.#lookupHits,
      rebuilds: this.#rebuilds,
    }
  }
}

function tableIndex(table: VisibleTableSnapshot): TableIndex {
  const byColumn = new Map<string, Map<string, number[]>>()
  for (const column of table.columns) {
    byColumn.set(column, new Map())
  }
  table.rows.forEach((row, rowIndex) => {
    for (const column of table.columns) {
      const value = row[column]
      const columnIndex = byColumn.get(column)
      if (value === undefined || columnIndex === undefined) {
        continue
      }
      const key = indexKey(value)
      const bucket = columnIndex.get(key) ?? []
      bucket.push(rowIndex)
      columnIndex.set(key, bucket)
    }
  })
  return { byColumn, rows: table.rows }
}

function candidateRows(
  table: TableIndex,
  filters: readonly EqualityFilter[],
): readonly number[] | null {
  let selected: readonly number[] | null = null
  for (const filter of filters) {
    const columnIndex = table.byColumn.get(filter.column)
    if (columnIndex === undefined) {
      continue
    }
    const bucket = columnIndex.get(indexKey(filter.value)) ?? []
    if (selected === null || bucket.length < selected.length) {
      selected = bucket
    }
  }
  return selected
}

function matchesFilters(row: SqlRow, filters: readonly EqualityFilter[]): boolean {
  return filters.every((filter) => row[filter.column] === filter.value)
}

function parseIndexedSelect(sql: string): IndexedSelectQuery | null {
  const match = SELECT_PATTERN.exec(sql.trim())
  const tableName = match?.[1]
  const where = match?.[2]
  if (tableName === undefined || where === undefined) {
    return null
  }
  const filters = parseWhere(where)
  return filters === null ? null : { filters, tableName }
}

function parseWhere(where: string): readonly EqualityFilter[] | null {
  const filters: EqualityFilter[] = []
  for (const condition of where.split(/\s+AND\s+/i)) {
    const filter = parseCondition(condition)
    if (filter === null) {
      return null
    }
    filters.push(filter)
  }
  return filters
}

function parseCondition(condition: string): EqualityFilter | null {
  const match = CONDITION_PATTERN.exec(condition.trim())
  const column = match?.[1]
  const literal = match?.[2]
  if (column === undefined || literal === undefined) {
    return null
  }
  const parsed = parseLiteral(literal)
  return parsed.kind === "invalid" ? null : { column, value: parsed.value }
}

function parseLiteral(literal: string): LiteralParseResult {
  if (/^NULL$/i.test(literal)) {
    return { kind: "value", value: null }
  }
  if (/^TRUE$/i.test(literal)) {
    return { kind: "value", value: true }
  }
  if (/^FALSE$/i.test(literal)) {
    return { kind: "value", value: false }
  }
  if (literal.startsWith("'") && literal.endsWith("'")) {
    return { kind: "value", value: literal.slice(1, -1).replaceAll("''", "'") }
  }
  const value = Number(literal)
  return Number.isFinite(value) ? { kind: "value", value } : { kind: "invalid" }
}

function indexKey(value: JsonPrimitive): string {
  if (value === null) {
    return "null:"
  }
  return `${typeof value}:${String(value)}`
}
