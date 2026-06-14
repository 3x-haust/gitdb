import { randomUUID } from "node:crypto"
import { mkdir, open, readFile, rm } from "node:fs/promises"
import { hostname } from "node:os"
import { dirname } from "node:path"
import { z } from "zod"
import { GitDbLockTimeoutError } from "../errors.js"
import { writeFileAtomically } from "./atomic-write.js"
import type { GitDbLock, GitDbLockInput } from "./store.js"

const DEFAULT_STALE_AFTER_MS = 30_000
const DEFAULT_HEARTBEAT_MS = 1_000

const LockFileSchema = z.object({
  createdAt: z.string(),
  heartbeatAt: z.string().optional(),
  hostname: z.string().optional(),
  pid: z.number().int().nonnegative().optional(),
  token: z.string().min(1),
})

type LocalLockRecord = {
  readonly createdAt: Date
  readonly heartbeatAt: Date
  readonly token: string
}

type LocalLockHeartbeat = {
  readonly stop: () => Promise<void>
}

export async function acquireLocalStoreLock(
  path: string,
  input: GitDbLockInput = {},
): Promise<GitDbLock> {
  const token = randomUUID()
  const startedAt = Date.now()
  const timeoutMs = input.timeoutMs ?? 0
  const staleAfterMs = input.staleAfterMs ?? DEFAULT_STALE_AFTER_MS
  await mkdir(dirname(path), { recursive: true })
  while (true) {
    try {
      await writeLockFile(path, token)
      const heartbeat = startHeartbeat(
        path,
        token,
        input.heartbeatMs ?? Math.min(DEFAULT_HEARTBEAT_MS, Math.max(25, staleAfterMs / 2)),
      )
      return {
        token,
        release: async () => {
          await heartbeat.stop()
          await releaseLock(path, token)
        },
      }
    } catch (error: unknown) {
      if (!isNodeError(error, "EEXIST")) {
        throw error
      }
      if (await removeStaleLock(path, staleAfterMs)) {
        continue
      }
      if (Date.now() - startedAt >= timeoutMs) {
        throw new GitDbLockTimeoutError("local store lock is held")
      }
      await sleep(25)
    }
  }
}

async function writeLockFile(path: string, token: string): Promise<void> {
  const handle = await open(path, "wx")
  try {
    await handle.writeFile(JSON.stringify(lockFilePayload(token)))
    await handle.sync()
  } finally {
    await handle.close()
  }
}

function startHeartbeat(path: string, token: string, heartbeatMs: number): LocalLockHeartbeat {
  let stopped = false
  let pending = Promise.resolve()
  const heartbeat = setInterval(() => {
    if (stopped) {
      return
    }
    pending = refreshHeartbeat(path, token).catch(() => {})
  }, heartbeatMs)
  heartbeat.unref()
  return {
    stop: async () => {
      stopped = true
      clearInterval(heartbeat)
      await pending
    },
  }
}

async function refreshHeartbeat(path: string, token: string): Promise<void> {
  const current = await readLock(path)
  if (current?.token !== token) {
    return
  }
  await writeFileAtomically(path, JSON.stringify(lockFilePayload(token, current.createdAt)))
}

async function releaseLock(path: string, token: string): Promise<void> {
  const current = await readLock(path)
  if (current?.token !== token) {
    return
  }
  await rm(path, { force: true })
}

async function removeStaleLock(path: string, staleAfterMs: number): Promise<boolean> {
  const current = await readLock(path)
  if (current === null) {
    await rm(path, { force: true })
    return true
  }
  if (Date.now() - current.heartbeatAt.getTime() < staleAfterMs) {
    return false
  }
  await rm(path, { force: true })
  return true
}

async function readLock(path: string): Promise<LocalLockRecord | null> {
  try {
    const parsed = LockFileSchema.safeParse(JSON.parse(await readFile(path, "utf8")))
    if (!parsed.success) {
      return null
    }
    return lockRecordFromFile(parsed.data)
  } catch (error: unknown) {
    if (isNodeError(error, "ENOENT")) {
      return null
    }
    if (error instanceof SyntaxError) {
      return null
    }
    throw error
  }
}

function lockRecordFromFile(file: z.infer<typeof LockFileSchema>): LocalLockRecord | null {
  const createdAt = new Date(file.createdAt)
  const heartbeatAt = file.heartbeatAt === undefined ? createdAt : new Date(file.heartbeatAt)
  if (Number.isNaN(createdAt.getTime()) || Number.isNaN(heartbeatAt.getTime())) {
    return null
  }
  return { createdAt, heartbeatAt, token: file.token }
}

function lockFilePayload(
  token: string,
  createdAt: Date = new Date(),
): z.infer<typeof LockFileSchema> {
  return {
    createdAt: createdAt.toISOString(),
    heartbeatAt: new Date().toISOString(),
    hostname: hostname(),
    pid: process.pid,
    token,
  }
}

function isNodeError(error: unknown, code: string): boolean {
  return error instanceof Error && "code" in error && error.code === code
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}
