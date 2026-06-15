import { mkdtemp, readFile, stat } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { GitHubPlaintextStore } from "../src/github/github-plaintext-store.js"
import type { GitHubConfig } from "../src/github/types.js"
import { LocalPlaintextStore } from "../src/storage/local-plaintext-store.js"
import type { GitDbManifest, PersistedMutation, SqlRow } from "../src/types.js"
import { segmentId } from "../src/types.js"

const octokit = vi.hoisted(() => ({
  createCommit: vi.fn(),
  createOrUpdateFileContents: vi.fn(),
  createTree: vi.fn(),
  getCommit: vi.fn(),
  getContent: vi.fn(),
  getRef: vi.fn(),
  updateRef: vi.fn(),
}))

vi.mock("@octokit/rest", () => ({
  Octokit: vi.fn(function MockOctokit() {
    return {
      git: {
        createCommit: octokit.createCommit,
        createTree: octokit.createTree,
        getCommit: octokit.getCommit,
        getRef: octokit.getRef,
        updateRef: octokit.updateRef,
      },
      repos: {
        createOrUpdateFileContents: octokit.createOrUpdateFileContents,
        getContent: octokit.getContent,
      },
    }
  }),
}))

const config = {
  branch: "main",
  owner: "3x-haust",
  prefix: "gitdb/v1",
  repo: "gitdb-example-db",
  token: "redacted-token",
} satisfies GitHubConfig

describe("page-level visible snapshots", () => {
  beforeEach(() => {
    octokit.createCommit.mockReset()
    octokit.createOrUpdateFileContents.mockReset()
    octokit.createTree.mockReset()
    octokit.getCommit.mockReset()
    octokit.getContent.mockReset()
    octokit.getRef.mockReset()
    octokit.updateRef.mockReset()
    mockGitDatabaseBase()
  })

  it("writes only changed table pages before checkpoint", async () => {
    // Given: a local plaintext snapshot spans three row pages.
    const root = await mkdtemp(join(tmpdir(), "gitdb-page-snapshot-"))
    const store = new LocalPlaintextStore({ root, visibleSnapshotPageSizeBytes: 1 })
    await store.writeVisibleSnapshot({
      sequence: 1,
      tables: [{ columns: ["id", "label"], name: "events", rows: rows(3) }],
    })
    const firstPage = join(root, "gitdb/v1/events/pages/000000.json")
    const secondPage = join(root, "gitdb/v1/events/pages/000001.json")
    const thirdPage = join(root, "gitdb/v1/events/pages/000002.json")
    const beforeFirst = await stat(firstPage)
    const beforeSecond = await stat(secondPage)
    const beforeThird = await stat(thirdPage)

    // When: one row in the second page changes.
    await store.writeVisibleSnapshot({
      sequence: 2,
      tables: [{ columns: ["id", "label"], name: "events", rows: changedRows(3, 1) }],
    })

    // Then: unchanged page files are not rewritten while the checkpoint advances.
    expect((await stat(firstPage)).ino).toBe(beforeFirst.ino)
    expect((await stat(secondPage)).ino).not.toBe(beforeSecond.ino)
    expect((await stat(thirdPage)).ino).toBe(beforeThird.ino)
    expect(await readFile(join(root, "gitdb/v1/snapshot.json"), "utf8")).toContain('"sequence": 2')
  })

  it("ignores page snapshots when the checkpoint is missing or stale", async () => {
    // Given: page files exist but the checkpoint does not match the manifest.
    const root = await mkdtemp(join(tmpdir(), "gitdb-stale-page-snapshot-"))
    const store = new LocalPlaintextStore({ root })
    const mutation: PersistedMutation = {
      at: "2026-06-14T00:00:00.000Z",
      sequence: 1,
      sql: "CREATE TABLE events (id STRING, label STRING)",
    }
    const manifest: GitDbManifest = {
      createdAt: mutation.at,
      logSegments: [segmentId("00000000000000000001")],
      sequence: 1,
      updatedAt: mutation.at,
      version: 1,
    }
    await store.writeVisibleSnapshot({
      sequence: 0,
      tables: [{ columns: ["id", "label"], name: "events", rows: rows(2) }],
    })
    await store.appendMutation(mutation)
    await store.writeManifest(manifest)

    // When: the store reads the derived snapshot.
    const snapshot = await store.readVisibleSnapshot()

    // Then: callers can reject it because the checkpoint sequence is stale.
    expect(snapshot?.sequence).toBe(0)
    expect(snapshot?.tables[0]?.rows).toHaveLength(2)
  })

  it("writes GitHub plaintext pages through one tree commit", async () => {
    // Given: a GitHub plaintext store receives a multi-page visible snapshot.
    const store = new GitHubPlaintextStore(config, { visibleSnapshotPageSizeBytes: 1 })

    // When: snapshot pages are written remotely.
    await store.writeVisibleSnapshot({
      sequence: 7,
      tables: [{ columns: ["id", "label"], name: "events", rows: rows(3) }],
    })

    // Then: one tree commit carries page files, page metadata, schema, and checkpoint.
    expect(octokit.createTree).toHaveBeenCalledTimes(1)
    expect(octokit.createOrUpdateFileContents).not.toHaveBeenCalled()
    expect(treePaths()).toEqual([
      "gitdb/v1/events/schema.json",
      "gitdb/v1/events/pages/000000.json",
      "gitdb/v1/events/pages/000001.json",
      "gitdb/v1/events/pages/000002.json",
      "gitdb/v1/events/pages.json",
      "gitdb/v1/events/indexes.json",
      "gitdb/v1/snapshot.json",
    ])
    expect(treeContentFor("gitdb/v1/events/pages/000001.json")).toContain("event 1")
  })
})

function rows(count: number): readonly SqlRow[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `e${index}`,
    label: `event ${index}`,
  }))
}

function changedRows(count: number, changedIndex: number): readonly SqlRow[] {
  return rows(count).map((row, index) =>
    index === changedIndex ? { ...row, label: `changed ${changedIndex}` } : row,
  )
}

function mockGitDatabaseBase(): void {
  octokit.getRef.mockResolvedValue({ data: { object: { sha: "base-commit-sha" } } })
  octokit.getCommit.mockResolvedValue({ data: { tree: { sha: "base-tree-sha" } } })
  octokit.createTree.mockResolvedValue({ data: { sha: "new-tree-sha" } })
  octokit.createCommit.mockResolvedValue({ data: { sha: "new-commit-sha" } })
  octokit.updateRef.mockResolvedValue({ data: {} })
}

function treePaths(): readonly string[] {
  return treeEntries().map((entry) => entry.path)
}

function treeContentFor(path: string): string {
  return treeEntries().find((entry) => entry.path === path)?.content ?? ""
}

function treeEntries(): readonly { readonly content: string; readonly path: string }[] {
  const request = octokit.createTree.mock.calls[0]?.[0]
  if (request === undefined || !Array.isArray(request.tree)) {
    throw new TypeError("expected createTree request with tree entries")
  }
  return request.tree.map((entry: { readonly content: string; readonly path: string }) => ({
    content: entry.content,
    path: entry.path,
  }))
}
