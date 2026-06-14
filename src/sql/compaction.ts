import { SqlExecutionError } from "../errors.js"
import type { GitDbCompactionResult, GitDbStore } from "../storage/store.js"
import type { GitDbManifest, VisibleDatabaseSnapshot } from "../types.js"
import { nextManifestMetadata } from "./manifest-metadata.js"

type EngineCompactionInput = {
  readonly manifest: GitDbManifest
  readonly snapshot: VisibleDatabaseSnapshot
  readonly store: GitDbStore
}

export async function compactEngineState(
  input: EngineCompactionInput,
): Promise<GitDbCompactionResult> {
  if (input.manifest.logSegments.length === 0) {
    return { deletedSegments: [], manifest: input.manifest }
  }
  if (input.store.writeVisibleSnapshot === undefined || input.store.compact === undefined) {
    throw new SqlExecutionError("COMPACT", "store does not support visible snapshot compaction")
  }
  await input.store.writeVisibleSnapshot(input.snapshot)
  const manifest = compactedManifest(input.manifest)
  await writeManifest(input.store, input.manifest.sequence, manifest)
  const result = await input.store.compact({
    compactThroughSequence: input.manifest.sequence,
    obsoleteSegments: input.manifest.logSegments,
  })
  return { deletedSegments: result.deletedSegments, manifest }
}

function compactedManifest(manifest: GitDbManifest): GitDbManifest {
  return {
    ...manifest,
    logSegments: [],
    metadata: nextManifestMetadata(manifest),
    updatedAt: new Date().toISOString(),
    version: 2 as const,
  }
}

async function writeManifest(
  store: GitDbStore,
  expectedSequence: number,
  manifest: GitDbManifest,
): Promise<void> {
  if (store.compareAndSwapManifest === undefined) {
    await store.writeManifest(manifest)
    return
  }
  const swapped = await store.compareAndSwapManifest({ expectedSequence, manifest })
  if (!swapped) {
    throw new SqlExecutionError("COMPACT", "manifest changed during compaction")
  }
}
