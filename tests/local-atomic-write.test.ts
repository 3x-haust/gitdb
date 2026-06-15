import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { afterEach, describe, expect, it } from "vitest"
import { writeFileAtomically } from "../src/storage/atomic-write.js"

describe("atomic local writes", () => {
  const roots: string[] = []

  afterEach(async () => {
    // Given: atomic write tests create isolated directories.
    const pending = roots.splice(0, roots.length)

    // When: a test completes.
    await Promise.all(pending.map((root) => rm(root, { force: true, recursive: true })))

    // Then: no temp state leaks across tests.
    expect(roots).toHaveLength(0)
  })

  it("does not leave torn manifest JSON visible after injected write failure", async () => {
    // Given: an existing manifest file and a failure before atomic rename.
    const root = await temporaryRoot(roots)
    const manifestPath = join(root, "gitdb/v1/manifest.json")
    await mkdir(join(root, "gitdb/v1"), { recursive: true })
    await writeFile(manifestPath, '{ "version": 1, "sequence": 1, "logSegments": [] }\n', "utf8")

    // When: the replacement write fails after the temp file receives bytes.
    await expect(
      writeFileAtomically(
        manifestPath,
        '{ "version": 1, "sequence": 2, "logSegments": ["partial"] }\n',
        {
          onStage: (stage) => {
            if (stage === "afterTempWrite") {
              throw new Error("injected temp-write failure")
            }
          },
        },
      ),
    ).rejects.toThrow("injected temp-write failure")

    // Then: the visible manifest is still complete, parseable, and old.
    const visible = await readFile(manifestPath, "utf8")
    expect(JSON.parse(visible)).toEqual({ logSegments: [], sequence: 1, version: 1 })
    expect(visible).not.toContain("partial")
  })

  it("leaves the new valid file visible when failure happens after rename", async () => {
    // Given: an existing JSON file and a failure after atomic rename.
    const root = await temporaryRoot(roots)
    const path = join(root, "state.json")
    await writeFile(path, '{ "value": "old" }\n', "utf8")

    // When: the write fails after the target path has been replaced.
    await expect(
      writeFileAtomically(path, '{ "value": "new" }\n', {
        onStage: (stage) => {
          if (stage === "afterRename") {
            throw new Error("injected post-rename failure")
          }
        },
      }),
    ).rejects.toThrow("injected post-rename failure")

    // Then: readers see a complete new file, not a torn intermediate.
    expect(JSON.parse(await readFile(path, "utf8"))).toEqual({ value: "new" })
  })

  it("does not expose partial opaque payloads after injected write failure", async () => {
    // Given: an existing encrypted payload-shaped file.
    const root = await temporaryRoot(roots)
    const path = join(root, "manifest.enc")
    await writeFile(path, "old-ciphertext-payload", "utf8")

    // When: a replacement opaque payload fails before rename.
    await expect(
      writeFileAtomically(path, "new-ciphertext-payload-that-must-not-appear", {
        onStage: (stage) => {
          if (stage === "afterTempWrite") {
            throw new Error("injected ciphertext failure")
          }
        },
      }),
    ).rejects.toThrow("injected ciphertext failure")

    // Then: readers still see the previous complete payload.
    await expect(readFile(path, "utf8")).resolves.toBe("old-ciphertext-payload")
  })
})

async function temporaryRoot(roots: string[]): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "gitdb-atomic-write-"))
  roots.push(root)
  return root
}
