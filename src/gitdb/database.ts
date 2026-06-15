import {
  GitDbEngine,
  type GitDbEngineOptions,
  type GitDbTransaction,
  type SnapshotPolicy,
} from "../sql/engine.js"
import type { GitDbCompactionResult } from "../storage/store.js"
import type { GitDbDurabilityMode, SqlResult, SqlRow } from "../types.js"
import { createTableSql, type GitDbTableDefinition } from "./schema.js"
import { GitDbTable } from "./table.js"

export type GitDbOpenOptions = {
  readonly durability?: GitDbDurabilityMode
  readonly snapshotPolicy?: SnapshotPolicy
  readonly store: GitDbEngineOptions["store"]
  readonly syncSchema?: boolean
  readonly tables?: readonly GitDbTableDefinition[]
}

export async function openGitDb(options: GitDbOpenOptions): Promise<GitDb> {
  return await GitDb.open(options)
}

export class GitDb {
  readonly #engine: GitDbEngine

  constructor(engine: GitDbEngine) {
    this.#engine = engine
  }

  static async open(options: GitDbOpenOptions): Promise<GitDb> {
    const engine = await GitDbEngine.open(engineOptions(options))
    const db = new GitDb(engine)
    if (options.syncSchema === true) {
      for (const table of options.tables ?? []) {
        await db.createTable(table)
      }
    }
    return db
  }

  table<Row extends object>(definition: GitDbTableDefinition<Row>): GitDbTable<Row> {
    return new GitDbTable(this.#engine, definition)
  }

  async createTable(definition: GitDbTableDefinition): Promise<void> {
    await this.#engine.execute(createTableSql(definition))
  }

  async execute(sql: string): Promise<SqlResult> {
    return await this.#engine.execute(sql)
  }

  async query(sql: string): Promise<readonly SqlRow[]> {
    return (await this.#engine.execute(sql)).rows
  }

  async transaction<T>(work: (transaction: GitDbTransaction) => Promise<T>): Promise<T> {
    return await this.#engine.transaction(work)
  }

  async compact(): Promise<GitDbCompactionResult> {
    return await this.#engine.compact()
  }

  getEngine(): GitDbEngine {
    return this.#engine
  }
}

function engineOptions(options: GitDbOpenOptions): GitDbEngineOptions {
  const durability = options.durability
  const snapshotPolicy = options.snapshotPolicy
  if (snapshotPolicy === undefined) {
    if (durability === undefined) {
      return { store: options.store }
    }
    return { durability, store: options.store }
  }
  if (durability === undefined) {
    return { snapshotPolicy, store: options.store }
  }
  return {
    durability,
    snapshotPolicy,
    store: options.store,
  }
}
