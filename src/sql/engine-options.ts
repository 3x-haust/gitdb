import type { GitDbStore } from "../storage/store.js"
import type { GitDbDurabilityMode } from "../types.js"
import type { SnapshotPolicy } from "./snapshot-policy.js"

export type GitDbEngineOptions = {
  readonly durability?: GitDbDurabilityMode
  readonly snapshotPolicy?: SnapshotPolicy
  readonly store: GitDbStore
}
