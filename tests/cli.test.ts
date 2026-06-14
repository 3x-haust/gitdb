import { Buffer } from "node:buffer"
import { readFile } from "node:fs/promises"
import { describe, expect, it } from "vitest"
import { generateKey } from "../src/cli/keygen.js"

describe("GitDB CLI contract", () => {
  it("generates base64url 32-byte encryption keys", () => {
    // Given: users need a key suitable for AES-GCM storage.
    const key = generateKey()

    // When: the key is decoded from the CLI-facing base64url representation.
    const bytes = Buffer.from(key, "base64url")

    // Then: the key has exactly the required entropy size.
    expect(bytes).toHaveLength(32)
    expect(key).toMatch(/^[A-Za-z0-9_-]+$/)
  })

  it("exposes keygen query and check commands from the CLI entrypoint", async () => {
    // Given: the published binary points at the CLI entrypoint.
    const source = await readFile("src/cli/main.ts", "utf8")

    // When: the command surface is inspected.
    const commands = ["keygen", "query", "check"] as const

    // Then: the expected first-party runtime commands remain present.
    for (const command of commands) {
      expect(source).toContain(`.command("${command}")`)
    }
    expect(source).toContain("createStoreFromEnv(process.env)")
  })
})
