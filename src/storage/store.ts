import { GitDbStorageError } from "../errors.js"
import type {
  GitDbManifest,
  PersistedMutation,
  SegmentId,
  VisibleDatabaseSnapshot,
} from "../types.js"

export interface GitDbStore {
  readonly capabilities?: GitDbStoreCapabilities
  readManifest(): Promise<GitDbManifest | null>
  writeManifest(manifest: GitDbManifest): Promise<void>
  appendMutation(mutation: PersistedMutation): Promise<SegmentId>
  readMutations(segments: readonly SegmentId[]): Promise<readonly PersistedMutation[]>
  readVisibleSnapshot?(): Promise<VisibleDatabaseSnapshot | null>
  writeVisibleSnapshot?(snapshot: VisibleDatabaseSnapshot): Promise<void>
  commitBatch?(batch: GitDbCommitBatch): Promise<GitDbCommitResult>
  compareAndSwapManifest?(input: ManifestCompareAndSwap): Promise<boolean>
  acquireLock?(input?: GitDbLockInput): Promise<GitDbLock>
  writeCheckpoint?(checkpoint: GitDbCheckpoint): Promise<void>
  compact?(input: GitDbCompactionInput): Promise<GitDbCompactionResult>
}

export interface GitDbStoreV2 extends GitDbStore {
  readonly capabilities: GitDbStoreCapabilities
  commitBatch(batch: GitDbCommitBatch): Promise<GitDbCommitResult>
}

export type GitDbStoreCapabilities = {
  readonly atomicLocal: boolean
  readonly compaction: boolean
  readonly encrypted: boolean
  readonly locks: boolean
  readonly remote: boolean
  readonly treeCommits: boolean
  readonly visibleSnapshots: boolean
}

export type ManifestCompareAndSwap = {
  readonly expectedSequence: number | null
  readonly manifest: GitDbManifest
}

export type GitDbCommitBatch = {
  readonly compareAndSwap?: Pick<ManifestCompareAndSwap, "expectedSequence">
  readonly manifest: GitDbManifest
  readonly mutations: readonly PersistedMutation[]
}

export type GitDbCommitResult = {
  readonly manifest: GitDbManifest
  readonly segments: readonly SegmentId[]
}

export type GitDbLockInput = {
  readonly heartbeatMs?: number
  readonly staleAfterMs?: number
  readonly timeoutMs?: number
}

export type GitDbLock = {
  readonly release: () => Promise<void>
  readonly token: string
}

export type GitDbCheckpoint = {
  readonly sequence: number
  readonly snapshot?: VisibleDatabaseSnapshot
}

export type GitDbCompactionInput = {
  readonly compactThroughSequence: number
  readonly obsoleteSegments: readonly SegmentId[]
}

export type GitDbCompactionResult = {
  readonly deletedSegments: readonly SegmentId[]
  readonly manifest: GitDbManifest
}

export function storeCapabilities(
  overrides: Partial<GitDbStoreCapabilities> = {},
): GitDbStoreCapabilities {
  return {
    atomicLocal: false,
    compaction: false,
    encrypted: false,
    locks: false,
    remote: false,
    treeCommits: false,
    visibleSnapshots: false,
    ...overrides,
  }
}

export function asGitDbStoreV2(store: GitDbStore): GitDbStoreV2 {
  if (isGitDbStoreV2(store)) {
    return store
  }
  const capabilities = store.capabilities ?? storeCapabilities()
  const readVisibleSnapshot = store.readVisibleSnapshot?.bind(store)
  const writeVisibleSnapshot = store.writeVisibleSnapshot?.bind(store)
  const compareAndSwapManifest = store.compareAndSwapManifest?.bind(store)
  const acquireLock = store.acquireLock?.bind(store)
  const writeCheckpoint = store.writeCheckpoint?.bind(store)
  const compact = store.compact?.bind(store)
  return {
    capabilities,
    readManifest: () => store.readManifest(),
    writeManifest: (manifest) => store.writeManifest(manifest),
    appendMutation: (mutation) => store.appendMutation(mutation),
    readMutations: (segments) => store.readMutations(segments),
    commitBatch: (batch) => commitBatchWithV1Store(store, batch),
    ...(readVisibleSnapshot === undefined ? {} : { readVisibleSnapshot }),
    ...(writeVisibleSnapshot === undefined ? {} : { writeVisibleSnapshot }),
    ...(compareAndSwapManifest === undefined ? {} : { compareAndSwapManifest }),
    ...(acquireLock === undefined ? {} : { acquireLock }),
    ...(writeCheckpoint === undefined ? {} : { writeCheckpoint }),
    ...(compact === undefined ? {} : { compact }),
  }
}

export async function commitBatchThroughStore(
  store: GitDbStore,
  batch: GitDbCommitBatch,
): Promise<GitDbCommitResult> {
  return await asGitDbStoreV2(store).commitBatch(batch)
}

function isGitDbStoreV2(store: GitDbStore): store is GitDbStoreV2 {
  return store.capabilities !== undefined && store.commitBatch !== undefined
}

export async function commitBatchWithV1Store(
  store: GitDbStore,
  batch: GitDbCommitBatch,
): Promise<GitDbCommitResult> {
  await assertManifestCompareAndSwap(store, batch.compareAndSwap)
  const segments: SegmentId[] = []
  for (const mutation of batch.mutations) {
    segments.push(await store.appendMutation(mutation))
  }
  await store.writeManifest(batch.manifest)
  return { manifest: batch.manifest, segments }
}

async function assertManifestCompareAndSwap(
  store: GitDbStore,
  compareAndSwap: Pick<ManifestCompareAndSwap, "expectedSequence"> | undefined,
): Promise<void> {
  if (compareAndSwap === undefined) {
    return
  }
  const manifest = await store.readManifest()
  const currentSequence = manifest?.sequence ?? null
  if (currentSequence !== compareAndSwap.expectedSequence) {
    throw new GitDbStorageError(
      `manifest compare-and-swap failed: expected sequence ${compareAndSwap.expectedSequence}, got ${currentSequence}`,
    )
  }
}
