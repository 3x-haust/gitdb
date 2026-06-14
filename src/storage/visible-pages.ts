import type { VisibleDatabaseSnapshot, VisibleTableSnapshot } from "../types.js"
import { stringifyPlaintext } from "./plaintext-codec.js"
import { visibleTableIndexArtifact } from "./visible-indexes.js"

export const DEFAULT_VISIBLE_SNAPSHOT_PAGE_SIZE_BYTES = 4 * 1024 * 1024

export type VisibleSnapshotFile = {
  readonly path: string
  readonly value: unknown
}

export type VisiblePageFile = {
  readonly fileName: string
  readonly rows: VisibleTableSnapshot["rows"]
}

export function visibleSnapshotFiles(
  snapshot: VisibleDatabaseSnapshot,
  pageSizeBytes: number,
): readonly VisibleSnapshotFile[] {
  const files = snapshot.tables.flatMap((table) => visibleTableFiles(table, pageSizeBytes))
  if (snapshot.sequence === undefined) {
    return files
  }
  return [...files, { path: "snapshot.json", value: { sequence: snapshot.sequence } }]
}

export function visibleTableFiles(
  table: VisibleTableSnapshot,
  pageSizeBytes: number,
): readonly VisibleSnapshotFile[] {
  const pages = visibleTablePages(table.rows, pageSizeBytes)
  return [
    {
      path: `${table.name}/schema.json`,
      value: { columns: table.columns, name: table.name },
    },
    ...pages.map((page) => ({
      path: `${table.name}/pages/${page.fileName}`,
      value: page.rows,
    })),
    {
      path: `${table.name}/pages.json`,
      value: {
        pages: pages.map((page) => page.fileName),
        rowCount: table.rows.length,
        version: 1,
      },
    },
    {
      path: `${table.name}/indexes.json`,
      value: visibleTableIndexArtifact(table),
    },
  ]
}

export function visibleTablePages(
  rows: VisibleTableSnapshot["rows"],
  pageSizeBytes: number,
): readonly VisiblePageFile[] {
  const targetSizeBytes = Math.max(1, Math.floor(pageSizeBytes))
  const pages: VisiblePageFile[] = []
  let currentRows: VisibleTableSnapshot["rows"] = []
  for (const row of rows) {
    const candidateRows = [...currentRows, row]
    if (currentRows.length > 0 && jsonSize(candidateRows) > targetSizeBytes) {
      pages.push(pageFile(pages.length, currentRows))
      currentRows = [row]
    } else {
      currentRows = candidateRows
    }
  }
  if (currentRows.length > 0) {
    pages.push(pageFile(pages.length, currentRows))
  }
  return pages
}

function pageFile(index: number, rows: VisibleTableSnapshot["rows"]): VisiblePageFile {
  return {
    fileName: `${index.toString().padStart(6, "0")}.json`,
    rows,
  }
}

function jsonSize(value: unknown): number {
  return Buffer.byteLength(stringifyPlaintext(value), "utf8")
}
