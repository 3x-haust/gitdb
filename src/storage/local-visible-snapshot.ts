import { readdir } from "node:fs/promises"
import { join } from "node:path"
import type { SqlRow, VisibleDatabaseSnapshot, VisibleTableSnapshot } from "../types.js"
import {
  parseVisibleSnapshotCheckpoint,
  parseVisibleTablePageIndex,
  parseVisibleTableRows,
  parseVisibleTableSchema,
} from "./plaintext-codec.js"
import { visibleSnapshotFiles } from "./visible-pages.js"

type LocalVisibleSnapshotInput = {
  readonly readNullable: (path: string) => Promise<string | null>
  readonly root: string
}

type LocalVisibleSnapshotWriteInput = {
  readonly pageSizeBytes: number
  readonly root: string
  readonly snapshot: VisibleDatabaseSnapshot
  readonly writeJson: (path: string, value: unknown) => Promise<void>
  readonly writeJsonIfChanged: (path: string, value: unknown) => Promise<void>
}

type VisibleRowsRead =
  | { readonly kind: "invalid" }
  | { readonly kind: "missing" }
  | { readonly kind: "rows"; readonly rows: VisibleTableSnapshot["rows"] }

export async function readLocalVisibleSnapshot(
  input: LocalVisibleSnapshotInput,
): Promise<VisibleDatabaseSnapshot | null> {
  const checkpoint = await readSnapshotCheckpoint(input)
  const tables: VisibleTableSnapshot[] = []
  for (const tableName of await readTableNames(input.root)) {
    const schemaPayload = await input.readNullable(join(input.root, tableName, "schema.json"))
    if (schemaPayload === null) {
      continue
    }
    const rows = await readVisibleRows(input, tableName)
    switch (rows.kind) {
      case "missing":
        continue
      case "invalid":
        return null
      case "rows":
        tables.push({ ...parseVisibleTableSchema(schemaPayload), rows: rows.rows })
        break
      default:
        return assertNever(rows)
    }
  }
  if (tables.length === 0) {
    return null
  }
  return checkpoint === undefined ? { tables } : { sequence: checkpoint, tables }
}

export async function writeLocalVisibleSnapshot(
  input: LocalVisibleSnapshotWriteInput,
): Promise<void> {
  for (const file of visibleSnapshotFiles(input.snapshot, input.pageSizeBytes)) {
    const path = join(input.root, ...file.path.split("/"))
    if (file.path === "snapshot.json") {
      await input.writeJson(path, file.value)
    } else {
      await input.writeJsonIfChanged(path, file.value)
    }
  }
}

async function readVisibleRows(
  input: LocalVisibleSnapshotInput,
  tableName: string,
): Promise<VisibleRowsRead> {
  const pageIndexPayload = await input.readNullable(join(input.root, tableName, "pages.json"))
  if (pageIndexPayload !== null) {
    return await readPagedRows(input, tableName, pageIndexPayload)
  }
  const dataPayload = await input.readNullable(join(input.root, tableName, "data.json"))
  return dataPayload === null
    ? { kind: "missing" }
    : { kind: "rows", rows: parseVisibleTableRows(dataPayload) }
}

async function readPagedRows(
  input: LocalVisibleSnapshotInput,
  tableName: string,
  pageIndexPayload: string,
): Promise<VisibleRowsRead> {
  const pageIndex = parseVisibleTablePageIndex(pageIndexPayload)
  const rows: SqlRow[] = []
  for (const page of pageIndex.pages) {
    const payload = await input.readNullable(join(input.root, tableName, "pages", page))
    if (payload === null) {
      return { kind: "invalid" }
    }
    rows.push(...parseVisibleTableRows(payload))
  }
  if (rows.length < pageIndex.rowCount) {
    return { kind: "invalid" }
  }
  return { kind: "rows", rows: rows.slice(0, pageIndex.rowCount) }
}

async function readTableNames(root: string): Promise<readonly string[]> {
  try {
    const entries = await readdir(root, { withFileTypes: true })
    return entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .filter((name) => name !== "log")
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") {
      return []
    }
    throw error
  }
}

async function readSnapshotCheckpoint(
  input: LocalVisibleSnapshotInput,
): Promise<number | undefined> {
  const payload = await input.readNullable(join(input.root, "snapshot.json"))
  if (payload === null) {
    return undefined
  }
  return parseVisibleSnapshotCheckpoint(payload)
}

function assertNever(value: never): never {
  throw new TypeError(`unexpected visible rows result ${JSON.stringify(value)}`)
}
