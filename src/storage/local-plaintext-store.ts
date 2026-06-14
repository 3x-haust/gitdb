import { readFile, unlink } from "node:fs/promises"
import { join } from "node:path"
import { GitDbStorageError } from "../errors.js"
import type {
  GitDbManifest,
  PersistedMutation,
  SegmentId,
  VisibleDatabaseSnapshot,
} from "../types.js"
import { writeFileAtomically } from "./atomic-write.js"
import { acquireLocalStoreLock } from "./local-lock.js"
import { readLocalVisibleSnapshot, writeLocalVisibleSnapshot } from "./local-visible-snapshot.js"
import {
  parsePlaintextManifest,
  parsePlaintextMutation,
  segmentIdForSequence,
  stringifyPlaintext,
} from "./plaintext-codec.js"
import {
  commitBatchWithV1Store,
  type GitDbCheckpoint,
  type GitDbCommitBatch,
  type GitDbCommitResult,
  type GitDbCompactionInput,
  type GitDbCompactionResult,
  type GitDbLock,
  type GitDbLockInput,
  type GitDbStore,
  type ManifestCompareAndSwap,
  storeCapabilities,
} from "./store.js"
import { DEFAULT_VISIBLE_SNAPSHOT_PAGE_SIZE_BYTES } from "./visible-pages.js"

type LocalPlaintextStoreOptions = {
  readonly root: string
  readonly visibleSnapshotPageSizeBytes?: number
}

export class LocalPlaintextStore implements GitDbStore {
  readonly capabilities = storeCapabilities({
    atomicLocal: true,
    compaction: true,
    locks: true,
    visibleSnapshots: true,
  })
  readonly #root: string
  readonly #visibleSnapshotPageSizeBytes: number

  constructor(options: LocalPlaintextStoreOptions) {
    this.#root = join(options.root, "gitdb", "v1")
    this.#visibleSnapshotPageSizeBytes =
      options.visibleSnapshotPageSizeBytes ?? DEFAULT_VISIBLE_SNAPSHOT_PAGE_SIZE_BYTES
  }

  async readManifest(): Promise<GitDbManifest | null> {
    const path = join(this.#root, "manifest.json")
    const payload = await this.#readNullable(path)
    if (payload === null) {
      return null
    }
    try {
      return parsePlaintextManifest(payload)
    } catch (error) {
      throw manifestReadError(path, error)
    }
  }

  async writeManifest(manifest: GitDbManifest): Promise<void> {
    await this.#writeJson(join(this.#root, "manifest.json"), manifest)
  }

  async appendMutation(mutation: PersistedMutation): Promise<SegmentId> {
    const id = segmentIdForSequence(mutation.sequence)
    await this.#writeJson(join(this.#root, "log", `${id}.json`), mutation)
    return id
  }

  async readMutations(segments: readonly SegmentId[]): Promise<readonly PersistedMutation[]> {
    const mutations: PersistedMutation[] = []
    for (const segment of segments) {
      const payload = await this.#readNullable(join(this.#root, "log", `${segment}.json`))
      if (payload === null) {
        throw new GitDbStorageError(`missing mutation segment ${segment}`)
      }
      mutations.push(parsePlaintextMutation(payload))
    }
    return mutations
  }

  async commitBatch(batch: GitDbCommitBatch): Promise<GitDbCommitResult> {
    const lock = await this.acquireLock({ timeoutMs: 0 })
    try {
      return await commitBatchWithV1Store(this, batch)
    } finally {
      await lock.release()
    }
  }

  async compareAndSwapManifest(input: ManifestCompareAndSwap): Promise<boolean> {
    const current = await this.readManifest()
    if ((current?.sequence ?? null) !== input.expectedSequence) {
      return false
    }
    await this.writeManifest(input.manifest)
    return true
  }

  async acquireLock(input?: GitDbLockInput): Promise<GitDbLock> {
    return await acquireLocalStoreLock(join(this.#root, "writer.lock"), input)
  }

  async writeCheckpoint(checkpoint: GitDbCheckpoint): Promise<void> {
    await this.#writeJson(join(this.#root, "checkpoint.json"), { sequence: checkpoint.sequence })
    if (checkpoint.snapshot !== undefined) {
      await this.writeVisibleSnapshot({ ...checkpoint.snapshot, sequence: checkpoint.sequence })
    }
  }

  async compact(input: GitDbCompactionInput): Promise<GitDbCompactionResult> {
    const deletedSegments: SegmentId[] = []
    for (const segment of input.obsoleteSegments) {
      if (sequenceForSegment(segment) > input.compactThroughSequence) {
        continue
      }
      const deleted = await this.#deleteSegment(segment)
      if (deleted) {
        deletedSegments.push(segment)
      }
    }
    const manifest = await this.readManifest()
    if (manifest === null) {
      throw new GitDbStorageError("missing manifest after compaction")
    }
    return { deletedSegments, manifest }
  }

  async readVisibleSnapshot(): Promise<VisibleDatabaseSnapshot | null> {
    return await readLocalVisibleSnapshot({
      readNullable: (path) => this.#readNullable(path),
      root: this.#root,
    })
  }

  async writeVisibleSnapshot(snapshot: VisibleDatabaseSnapshot): Promise<void> {
    await writeLocalVisibleSnapshot({
      pageSizeBytes: this.#visibleSnapshotPageSizeBytes,
      root: this.#root,
      snapshot,
      writeJson: (path, value) => this.#writeJson(path, value),
      writeJsonIfChanged: (path, value) => this.#writeJsonIfChanged(path, value),
    })
  }

  async #writeJson(path: string, value: unknown): Promise<void> {
    await writeFileAtomically(path, stringifyPlaintext(value))
  }

  async #writeJsonIfChanged(path: string, value: unknown): Promise<void> {
    const next = stringifyPlaintext(value)
    if ((await this.#readNullable(path)) === next) {
      return
    }
    await writeFileAtomically(path, next)
  }

  async #readNullable(path: string): Promise<string | null> {
    try {
      return await readFile(path, "utf8")
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "ENOENT") {
        return null
      }
      throw error
    }
  }

  async #deleteSegment(segment: SegmentId): Promise<boolean> {
    try {
      await unlink(join(this.#root, "log", `${segment}.json`))
      return true
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "ENOENT") {
        return false
      }
      throw error
    }
  }
}

function manifestReadError(path: string, error: unknown): GitDbStorageError {
  const detail = error instanceof Error ? error.message : String(error)
  return new GitDbStorageError(`failed to read manifest at ${path}: ${detail}`)
}

function sequenceForSegment(segment: SegmentId): number {
  return Number.parseInt(segment, 10)
}
