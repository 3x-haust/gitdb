export { generateKey } from "./cli/keygen.js"
export { createAesGcmCipher } from "./crypto/aes-gcm.js"
export {
  defineTable,
  GitDb,
  type GitDbColumnType,
  type GitDbInsertResult,
  type GitDbOpenOptions,
  GitDbTable,
  type GitDbTableDefinition,
  type GitDbTableIndexDefinition,
  type GitDbUpsertResult,
  type GitDbWhere,
  openGitDb,
} from "./gitdb/index.js"
export { GitHubEncryptedStore } from "./github/github-encrypted-store.js"
export { GitHubPlaintextStore } from "./github/github-plaintext-store.js"
export {
  GitDbEngine,
  type GitDbEngineOptions,
  type GitDbTransaction,
  type SnapshotPolicy,
} from "./sql/engine.js"
export { LocalEncryptedStore } from "./storage/local-encrypted-store.js"
export { LocalPlaintextStore } from "./storage/local-plaintext-store.js"
export {
  asGitDbStoreV2,
  commitBatchThroughStore,
  type GitDbCheckpoint,
  type GitDbCommitBatch,
  type GitDbCommitResult,
  type GitDbCompactionInput,
  type GitDbCompactionResult,
  type GitDbLock,
  type GitDbLockInput,
  type GitDbStore,
  type GitDbStoreCapabilities,
  type GitDbStoreV2,
  type ManifestCompareAndSwap,
} from "./storage/store.js"
export type {
  GitDbDurabilityMode,
  GitDbManifest,
  PersistedMutation,
  SqlResult,
  SqlRow,
} from "./types.js"
