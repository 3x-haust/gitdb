import {
  parseVisibleSnapshotCheckpoint,
  parseVisibleTablePageIndex,
  parseVisibleTableRows,
  parseVisibleTableSchema,
  stringifyPlaintext,
} from "../storage/plaintext-codec.js"
import { visibleSnapshotFiles } from "../storage/visible-pages.js"
import type { SqlRow, VisibleDatabaseSnapshot, VisibleTableSnapshot } from "../types.js"
import type { GitHubTreeEntry } from "./git-database-client.js"

type GitHubVisibleSnapshotInput = {
  readonly prefix: string
  readonly readNullable: (path: string) => Promise<string | null>
  readonly readTableNames: () => Promise<readonly string[]>
}

type VisibleRowsRead =
  | { readonly kind: "invalid" }
  | { readonly kind: "missing" }
  | { readonly kind: "rows"; readonly rows: VisibleTableSnapshot["rows"] }

export function githubVisibleSnapshotEntries(
  prefix: string,
  snapshot: VisibleDatabaseSnapshot,
  pageSizeBytes: number,
): readonly GitHubTreeEntry[] {
  return visibleSnapshotFiles(snapshot, pageSizeBytes).map((file) => ({
    content: stringifyPlaintext(file.value),
    path: `${prefix}/${file.path}`,
  }))
}

export async function readGitHubVisibleSnapshot(
  input: GitHubVisibleSnapshotInput,
): Promise<VisibleDatabaseSnapshot | null> {
  const checkpoint = await readSnapshotCheckpoint(input)
  const tables: VisibleTableSnapshot[] = []
  for (const tableName of await input.readTableNames()) {
    const schemaPayload = await input.readNullable(`${input.prefix}/${tableName}/schema.json`)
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

async function readVisibleRows(
  input: GitHubVisibleSnapshotInput,
  tableName: string,
): Promise<VisibleRowsRead> {
  const pageIndexPayload = await input.readNullable(`${input.prefix}/${tableName}/pages.json`)
  if (pageIndexPayload !== null) {
    return await readPagedRows(input, tableName, pageIndexPayload)
  }
  const dataPayload = await input.readNullable(`${input.prefix}/${tableName}/data.json`)
  return dataPayload === null
    ? { kind: "missing" }
    : { kind: "rows", rows: parseVisibleTableRows(dataPayload) }
}

async function readPagedRows(
  input: GitHubVisibleSnapshotInput,
  tableName: string,
  pageIndexPayload: string,
): Promise<VisibleRowsRead> {
  const pageIndex = parseVisibleTablePageIndex(pageIndexPayload)
  const rows: SqlRow[] = []
  for (const page of pageIndex.pages) {
    const payload = await input.readNullable(`${input.prefix}/${tableName}/pages/${page}`)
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

async function readSnapshotCheckpoint(
  input: GitHubVisibleSnapshotInput,
): Promise<number | undefined> {
  const payload = await input.readNullable(`${input.prefix}/snapshot.json`)
  if (payload === null) {
    return undefined
  }
  return parseVisibleSnapshotCheckpoint(payload)
}

function assertNever(value: never): never {
  throw new TypeError(`unexpected visible rows result ${JSON.stringify(value)}`)
}
