import { z } from "zod"
import {
  type GitDbManifest,
  type GitDbManifestMetadata,
  type PersistedMutation,
  type SegmentId,
  segmentId,
  type VisibleDatabaseSnapshot,
  type VisibleTableSchema,
  type VisibleTableSnapshot,
} from "../types.js"

const ManifestSchema = z.object({
  version: z.union([z.literal(1), z.literal(2)]),
  sequence: z.number().int().nonnegative(),
  createdAt: z.string(),
  updatedAt: z.string(),
  logSegments: z.array(z.string()),
  metadata: z
    .object({
      migratedFrom: z.literal(1).optional(),
      storageEngine: z.literal("gitdb"),
    })
    .optional(),
})

const MutationSchema = z.object({
  sequence: z.number().int().positive(),
  sql: z.string(),
  at: z.string(),
})

const VisibleTableSchemaSchema = z.object({
  name: z.string().min(1),
  columns: z.array(z.string().min(1)),
})

const VisibleTableRowsSchema = z.array(
  z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()])),
)

const VisibleTablePageIndexSchema = z.object({
  pages: z.array(z.string().min(1)),
  rowCount: z.number().int().nonnegative(),
  version: z.literal(1).optional(),
})

const VisibleSnapshotCheckpointSchema = z.object({
  sequence: z.number().int().nonnegative().optional(),
})

const VisibleTableSnapshotSchema = VisibleTableSchemaSchema.extend({
  rows: z.array(z.record(z.string(), z.union([z.string(), z.number(), z.boolean(), z.null()]))),
})

const VisibleDatabaseSnapshotSchema = z.object({
  sequence: z.number().int().nonnegative().optional(),
  tables: z.array(VisibleTableSnapshotSchema),
})

export function parsePlaintextManifest(payload: string): GitDbManifest {
  const parsed = ManifestSchema.parse(JSON.parse(payload))
  const manifest = {
    createdAt: parsed.createdAt,
    logSegments: parsed.logSegments.map(segmentId),
    sequence: parsed.sequence,
    updatedAt: parsed.updatedAt,
    version: parsed.version,
  }
  const metadata = normalizeManifestMetadata(parsed.metadata)
  return metadata === undefined ? manifest : { ...manifest, metadata }
}

export function parsePlaintextMutation(payload: string): PersistedMutation {
  return MutationSchema.parse(JSON.parse(payload))
}

export function parseVisibleTableSnapshot(payload: string): VisibleTableSnapshot {
  return VisibleTableSnapshotSchema.parse(JSON.parse(payload))
}

export function parseVisibleTableSchema(payload: string): VisibleTableSchema {
  return VisibleTableSchemaSchema.parse(JSON.parse(payload))
}

export function parseVisibleTableRows(payload: string): VisibleTableSnapshot["rows"] {
  return VisibleTableRowsSchema.parse(JSON.parse(payload))
}

export function parseVisibleTablePageIndex(payload: string): {
  readonly pages: readonly string[]
  readonly rowCount: number
} {
  return VisibleTablePageIndexSchema.parse(JSON.parse(payload))
}

export function parseVisibleSnapshotCheckpoint(payload: string): number | undefined {
  return VisibleSnapshotCheckpointSchema.parse(JSON.parse(payload)).sequence
}

export function parseVisibleDatabaseSnapshot(payload: string): VisibleDatabaseSnapshot {
  const parsed = VisibleDatabaseSnapshotSchema.parse(JSON.parse(payload))
  return parsed.sequence === undefined
    ? { tables: parsed.tables }
    : { sequence: parsed.sequence, tables: parsed.tables }
}

export function stringifyPlaintext(value: unknown): string {
  return JSON.stringify(value, null, 2)
}

export function segmentIdForSequence(sequence: number): SegmentId {
  return segmentId(sequence.toString().padStart(20, "0"))
}

function normalizeManifestMetadata(
  metadata: { readonly migratedFrom?: 1 | undefined; readonly storageEngine: "gitdb" } | undefined,
): GitDbManifestMetadata | undefined {
  if (metadata === undefined) {
    return undefined
  }
  return metadata.migratedFrom === undefined
    ? { storageEngine: metadata.storageEngine }
    : { migratedFrom: metadata.migratedFrom, storageEngine: metadata.storageEngine }
}
