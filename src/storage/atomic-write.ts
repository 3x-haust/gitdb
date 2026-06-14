import { randomUUID } from "node:crypto"
import { mkdir, open, rename, rm } from "node:fs/promises"
import { basename, dirname, join } from "node:path"

export type AtomicWriteStage =
  | "afterTempWrite"
  | "afterFileSync"
  | "beforeRename"
  | "afterRename"
  | "afterDirectorySync"

export type AtomicWriteOptions = {
  readonly onStage?: (stage: AtomicWriteStage) => Promise<void> | void
}

export type AtomicWriteReceipt = {
  readonly directorySync: "synced" | "unsupported"
  readonly path: string
}

type AtomicWriteData = string | Uint8Array

export async function writeFileAtomically(
  path: string,
  data: AtomicWriteData,
  options: AtomicWriteOptions = {},
): Promise<AtomicWriteReceipt> {
  const directory = dirname(path)
  await mkdir(directory, { recursive: true })
  const tempPath = join(directory, `.${basename(path)}.${process.pid}.${randomUUID()}.tmp`)
  let handle: Awaited<ReturnType<typeof open>> | undefined
  let renamed = false
  try {
    handle = await open(tempPath, "wx")
    await handle.writeFile(data)
    await options.onStage?.("afterTempWrite")
    await handle.sync()
    await options.onStage?.("afterFileSync")
    await handle.close()
    handle = undefined
    await options.onStage?.("beforeRename")
    await rename(tempPath, path)
    renamed = true
    await options.onStage?.("afterRename")
    const directorySync = await syncDirectory(directory)
    await options.onStage?.("afterDirectorySync")
    return { directorySync, path }
  } catch (error: unknown) {
    if (handle !== undefined) {
      await closeBestEffort(handle)
    }
    if (!renamed) {
      await removeBestEffort(tempPath)
    }
    throw error
  }
}

async function syncDirectory(path: string): Promise<AtomicWriteReceipt["directorySync"]> {
  let handle: Awaited<ReturnType<typeof open>> | undefined
  try {
    handle = await open(path, "r")
    await handle.sync()
    return "synced"
  } catch (error: unknown) {
    if (isUnsupportedDirectorySync(error)) {
      return "unsupported"
    }
    throw error
  } finally {
    if (handle !== undefined) {
      await handle.close()
    }
  }
}

async function closeBestEffort(handle: Awaited<ReturnType<typeof open>>): Promise<void> {
  try {
    await handle.close()
  } catch (error: unknown) {
    if (!(error instanceof Error)) {
      throw error
    }
  }
}

async function removeBestEffort(path: string): Promise<void> {
  try {
    await rm(path, { force: true })
  } catch (error: unknown) {
    if (!(error instanceof Error)) {
      throw error
    }
  }
}

function isUnsupportedDirectorySync(error: unknown): boolean {
  if (!(error instanceof Error) || !("code" in error) || typeof error.code !== "string") {
    return false
  }
  return ["EACCES", "EISDIR", "EINVAL", "ENOTSUP", "EPERM"].includes(error.code)
}
