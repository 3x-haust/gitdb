import { type ChildProcessWithoutNullStreams, spawn } from "node:child_process"
import { once } from "node:events"
import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from "node:fs/promises"
import { hostname } from "node:os"
import { dirname, join } from "node:path"
import { setTimeout as delay } from "node:timers/promises"
import { afterEach, describe, expect, it } from "vitest"
import { z } from "zod"
import { GitDbEngine } from "../src/sql/engine.js"
import { LocalPlaintextStore } from "../src/storage/local-plaintext-store.js"

const LockPayloadSchema = z.object({
  createdAt: z.string(),
  heartbeatAt: z.string(),
  hostname: z.string(),
  pid: z.number(),
  token: z.string(),
})

describe("local store writer locks", () => {
  const roots: string[] = []

  afterEach(async () => {
    // Given: lock tests create isolated filesystem roots.
    const pending = roots.splice(0, roots.length)

    // When: each test finishes.
    await Promise.all(pending.map((root) => rm(root, { force: true, recursive: true })))

    // Then: no local lock state leaks between process-level tests.
    expect(roots).toHaveLength(0)
  })

  it("rejects concurrent writers to the same root", async () => {
    // Given: another real process holds the writer lock for a local root.
    const root = await mkdtemp(join("/tmp", "gitdb-lock-contention-"))
    roots.push(root)
    const lockPath = writerLockPath(root)
    const readyPath = join(root, "holder.ready")
    const holder = startLockHolder(lockPath, readyPath)

    try {
      await waitForFile(readyPath)
      const engine = await GitDbEngine.open({ store: new LocalPlaintextStore({ root }) })

      // When/Then: a second writer fails before advancing the manifest boundary.
      await expect(engine.execute("CREATE TABLE events (id STRING)")).rejects.toMatchObject({
        name: "GitDbLockTimeoutError",
      })
      const manifest = await new LocalPlaintextStore({ root }).readManifest()
      expect(manifest?.sequence ?? 0).toBe(0)
    } finally {
      await stopLockHolder(holder)
    }
  })

  it("records owner metadata and recovers stale writer locks", async () => {
    // Given: a local store acquires the writer lock itself.
    const root = await mkdtemp(join("/tmp", "gitdb-lock-metadata-"))
    roots.push(root)
    const store = new LocalPlaintextStore({ root })
    const lock = await store.acquireLock({ staleAfterMs: 30_000, timeoutMs: 0 })
    const payload = LockPayloadSchema.parse(
      JSON.parse(await readFile(writerLockPath(root), "utf8")),
    )

    // When/Then: the durable lock identifies its owner and heartbeat timestamp.
    expect(payload).toMatchObject({
      hostname: hostname(),
      pid: process.pid,
      token: lock.token,
    })
    expect(typeof payload["createdAt"]).toBe("string")
    expect(typeof payload["heartbeatAt"]).toBe("string")
    await lock.release()

    // Given: a stale lock is left behind by a dead writer.
    await mkdir(dirname(writerLockPath(root)), { recursive: true })
    await writeFile(
      writerLockPath(root),
      JSON.stringify({
        createdAt: "2000-01-01T00:00:00.000Z",
        heartbeatAt: "2000-01-01T00:00:00.000Z",
        hostname: "stale-host",
        pid: 0,
        token: "stale-token",
      }),
    )

    // When/Then: a new writer can recover the stale lock.
    const recovered = await store.acquireLock({ staleAfterMs: 1, timeoutMs: 0 })
    expect(recovered.token).not.toBe("stale-token")
    await recovered.release()
  })
})

function writerLockPath(root: string): string {
  return join(root, "gitdb", "v1", "writer.lock")
}

function startLockHolder(lockPath: string, readyPath: string): ChildProcessWithoutNullStreams {
  const script = `
    const { mkdir, rm, writeFile } = await import("node:fs/promises")
    const { hostname } = await import("node:os")
    const { dirname } = await import("node:path")
    const [lockPath, readyPath] = process.argv.slice(-2)
    const token = "child-lock"
    const payload = () => JSON.stringify({
      createdAt: new Date().toISOString(),
      heartbeatAt: new Date().toISOString(),
      hostname: hostname(),
      pid: process.pid,
      token,
    })
    await mkdir(dirname(lockPath), { recursive: true })
    await writeFile(lockPath, payload())
    await writeFile(readyPath, "ready")
    const heartbeat = setInterval(() => {
      void writeFile(lockPath, payload()).catch(() => {})
    }, 50)
    process.on("SIGTERM", () => {
      clearInterval(heartbeat)
      rm(lockPath, { force: true }).finally(() => process.exit(0))
    })
    setInterval(() => undefined, 1_000)
  `
  return spawn(process.execPath, ["--input-type=module", "-e", script, lockPath, readyPath])
}

async function stopLockHolder(child: ChildProcessWithoutNullStreams): Promise<void> {
  if (child.exitCode !== null) {
    return
  }
  child.kill("SIGTERM")
  await once(child, "exit")
}

async function waitForFile(path: string): Promise<void> {
  const deadline = Date.now() + 3_000
  while (Date.now() < deadline) {
    try {
      await stat(path)
      return
    } catch (error) {
      if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) {
        throw error
      }
      await delay(10)
    }
  }
  throw new Error(`timed out waiting for ${path}`)
}
