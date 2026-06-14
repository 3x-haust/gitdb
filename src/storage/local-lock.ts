import { randomUUID } from "node:crypto"
import { mkdir, open, readFile, rm } from "node:fs/promises"
import { dirname } from "node:path"
import { GitDbStorageError } from "../errors.js"
import type { GitDbLock, GitDbLockInput } from "./store.js"

const DEFAULT_STALE_AFTER_MS = 30_000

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
      return {
        token,
        release: async () => {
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
        throw new GitDbStorageError("local store lock is held")
      }
      await sleep(25)
    }
  }
}

async function writeLockFile(path: string, token: string): Promise<void> {
  const handle = await open(path, "wx")
  try {
    await handle.writeFile(JSON.stringify({ createdAt: new Date().toISOString(), token }))
    await handle.sync()
  } finally {
    await handle.close()
  }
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
  if (Date.now() - current.createdAt.getTime() < staleAfterMs) {
    return false
  }
  await rm(path, { force: true })
  return true
}

async function readLock(
  path: string,
): Promise<{ readonly createdAt: Date; readonly token: string } | null> {
  try {
    const parsed = JSON.parse(await readFile(path, "utf8"))
    if (
      typeof parsed !== "object" ||
      parsed === null ||
      typeof parsed.token !== "string" ||
      typeof parsed.createdAt !== "string"
    ) {
      return null
    }
    return { createdAt: new Date(parsed.createdAt), token: parsed.token }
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

function isNodeError(error: unknown, code: string): boolean {
  return error instanceof Error && "code" in error && error.code === code
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}
