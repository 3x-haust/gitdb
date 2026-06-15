import { SqlExecutionError } from "../errors.js"

export type SnapshotPolicy =
  | { readonly mode: "everyMutation" }
  | { readonly mode: "interval"; readonly mutations: number }

export function shouldPersistVisibleSnapshot(policy: SnapshotPolicy, sequence: number): boolean {
  switch (policy.mode) {
    case "everyMutation":
      return true
    case "interval":
      return sequence % policy.mutations === 0
    default:
      return assertNever(policy)
  }
}

function assertNever(value: never): never {
  throw new SqlExecutionError(
    "snapshot policy",
    `unexpected snapshot policy ${JSON.stringify(value)}`,
  )
}
