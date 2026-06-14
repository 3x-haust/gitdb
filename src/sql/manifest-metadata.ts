import type { GitDbManifest, GitDbManifestMetadata } from "../types.js"

export function nextManifestMetadata(manifest: GitDbManifest): GitDbManifestMetadata {
  if (manifest.version === 1) {
    return { migratedFrom: 1, storageEngine: "gitdb" }
  }
  return manifest.metadata ?? { storageEngine: "gitdb" }
}
