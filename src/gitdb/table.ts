import type { GitDbEngine } from "../sql/engine.js"
import type { SqlResult } from "../types.js"
import {
  deleteSql,
  type GitDbTableDefinition,
  type GitDbWhere,
  insertSql,
  parseTableRow,
  primitiveValueForKey,
  selectSql,
} from "./schema.js"

export type GitDbInsertResult = {
  readonly inserted: number
}

export type GitDbUpsertResult = {
  readonly upserted: number
}

export class GitDbTable<Row extends object> {
  readonly #engine: GitDbEngine
  readonly #definition: GitDbTableDefinition<Row>

  constructor(engine: GitDbEngine, definition: GitDbTableDefinition<Row>) {
    this.#engine = engine
    this.#definition = definition
  }

  async insert(row: Row): Promise<GitDbInsertResult> {
    return await this.insertMany([row])
  }

  async insertMany(rows: readonly Row[]): Promise<GitDbInsertResult> {
    if (rows.length === 0) {
      return { inserted: 0 }
    }
    await this.#engine.transaction(async (transaction) => {
      for (const row of rows) {
        await transaction.execute(insertSql(this.#definition, row))
      }
    })
    return { inserted: rows.length }
  }

  async upsert(row: Row): Promise<GitDbUpsertResult> {
    return await this.upsertMany([row])
  }

  async upsertMany(rows: readonly Row[]): Promise<GitDbUpsertResult> {
    if (rows.length === 0) {
      return { upserted: 0 }
    }
    await this.#engine.transaction(async (transaction) => {
      for (const row of rows) {
        await transaction.execute(
          deleteSql(this.#definition, primaryKeyWhere(this.#definition, row)),
        )
        await transaction.execute(insertSql(this.#definition, row))
      }
    })
    return { upserted: rows.length }
  }

  async select(where: GitDbWhere<Row> = {}): Promise<readonly Row[]> {
    const result = await this.#engine.execute(selectSql(this.#definition, where))
    return result.rows.map((row) => parseTableRow(this.#definition, row))
  }

  async first(where: GitDbWhere<Row>): Promise<Row | null> {
    const rows = await this.select(where)
    return rows[0] ?? null
  }

  async deleteWhere(where: GitDbWhere<Row>): Promise<number> {
    const result: SqlResult = await this.#engine.execute(deleteSql(this.#definition, where))
    return result.rowCount
  }
}

function primaryKeyWhere<Row extends object>(
  definition: GitDbTableDefinition<Row>,
  row: Row,
): GitDbWhere<Row> {
  const value = primitiveValueForKey(row, definition.primaryKey)
  const where: GitDbWhere<Row> = {}
  where[definition.primaryKey] = value
  return where
}
