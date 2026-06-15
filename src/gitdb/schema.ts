import { type ZodType, z } from "zod"
import { GitDbSchemaError } from "../errors.js"
import { sqlLiteral } from "../sql/rows.js"
import type { JsonPrimitive, SqlRow } from "../types.js"

const GitDbColumnTypes = ["STRING", "INT", "FLOAT", "BOOL"] as const
const SqlIdentifierSchema = z.string().regex(/^[A-Za-z_][A-Za-z0-9_]*$/)

const TableDefinitionMetadataSchema = z
  .object({
    columns: z.record(z.string().min(1), z.enum(GitDbColumnTypes)),
    indexes: z
      .array(
        z.object({
          columns: z.array(z.string().min(1)).min(1),
          name: SqlIdentifierSchema,
        }),
      )
      .optional(),
    name: SqlIdentifierSchema,
    primaryKey: z.string().min(1),
  })
  .superRefine((definition, context) => {
    if (!(definition.primaryKey in definition.columns)) {
      context.addIssue({
        code: "custom",
        message: "primaryKey must exist in columns",
        path: ["primaryKey"],
      })
    }
    definition.indexes?.forEach((index, indexOffset) => {
      index.columns.forEach((column, columnOffset) => {
        if (!(column in definition.columns)) {
          context.addIssue({
            code: "custom",
            message: `indexed column ${column} does not exist`,
            path: ["indexes", indexOffset, "columns", columnOffset],
          })
        }
      })
    })
  })

export type GitDbColumnType = (typeof GitDbColumnTypes)[number]

export type GitDbTableIndexDefinition<ColumnName extends string = string> = {
  readonly columns: readonly ColumnName[]
  readonly name: string
}

export type GitDbTableDefinition<Row extends object = SqlRow> = {
  readonly columns: Readonly<Record<Extract<keyof Row, string>, GitDbColumnType>>
  readonly indexes?: readonly GitDbTableIndexDefinition<Extract<keyof Row, string>>[]
  readonly name: string
  readonly primaryKey: Extract<keyof Row, string>
  readonly row: ZodType<Row>
}

export type GitDbWhere<Row extends object> = Partial<
  Record<Extract<keyof Row, string>, JsonPrimitive>
>

export function defineTable<Row extends object>(
  definition: GitDbTableDefinition<Row>,
): GitDbTableDefinition<Row> {
  TableDefinitionMetadataSchema.parse({
    columns: definition.columns,
    indexes: definition.indexes,
    name: definition.name,
    primaryKey: definition.primaryKey,
  })
  return definition
}

export function createTableSql(definition: GitDbTableDefinition): string {
  const columns = Object.entries(definition.columns)
    .map(([name, type]) => `${identifier(name)} ${type}`)
    .join(", ")
  return `CREATE TABLE IF NOT EXISTS ${identifier(definition.name)} (${columns})`
}

export function insertSql<Row extends object>(
  definition: GitDbTableDefinition<Row>,
  row: Row,
): string {
  const columns = Object.keys(definition.columns)
  const names = columns.map(identifier).join(", ")
  const values = columns.map((column) => sqlLiteral(valueForKey(row, column))).join(", ")
  return `INSERT INTO ${identifier(definition.name)} (${names}) VALUES (${values})`
}

export function selectSql<Row extends object>(
  definition: GitDbTableDefinition<Row>,
  where: GitDbWhere<Row>,
): string {
  const clause = whereClause(where)
  return `SELECT * FROM ${identifier(definition.name)}${clause}`
}

export function deleteSql<Row extends object>(
  definition: GitDbTableDefinition<Row>,
  where: GitDbWhere<Row>,
): string {
  const clause = whereClause(where)
  if (clause.length === 0) {
    throw new GitDbSchemaError("deleteWhere requires a non-empty where clause")
  }
  return `DELETE FROM ${identifier(definition.name)}${clause}`
}

export function parseTableRow<Row extends object>(
  definition: GitDbTableDefinition<Row>,
  row: SqlRow,
): Row {
  return definition.row.parse(projectSqlRow(definition, row))
}

export function primitiveValueForKey<Row extends object>(row: Row, key: string): JsonPrimitive {
  const value: unknown = Reflect.get(row, key)
  if (isJsonPrimitive(value)) {
    return value
  }
  throw new GitDbSchemaError(`table value for ${key} must be a JSON primitive`)
}

function whereClause<Row extends object>(where: GitDbWhere<Row>): string {
  if (Object.keys(where).length === 0) {
    return ""
  }
  const parts = Object.entries(where).map(
    ([column, value]) => `${identifier(column)} = ${sqlLiteral(value)}`,
  )
  return ` WHERE ${parts.join(" AND ")}`
}

function identifier(value: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(value)) {
    throw new GitDbSchemaError(`invalid SQL identifier: ${value}`)
  }
  return value
}

function valueForKey<Row extends object>(row: Row, key: string): JsonPrimitive {
  return primitiveValueForKey(row, key)
}

function projectSqlRow<Row extends object>(
  definition: GitDbTableDefinition<Row>,
  row: SqlRow,
): SqlRow {
  const projected: Record<string, JsonPrimitive> = {}
  for (const column of Object.keys(definition.columns)) {
    projected[column] = row[column] ?? null
  }
  return projected
}

function isJsonPrimitive(value: unknown): value is JsonPrimitive {
  return (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  )
}
