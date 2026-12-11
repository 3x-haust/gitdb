export const GITHUB = "https://github.com/3x-haust/gitdb";
export const NPM = "https://www.npmjs.com/package/@3xhaust/gitdb";
export const DOCS = `${GITHUB}/blob/main/docs`;
export const INSTALL = "npm install @3xhaust/gitdb";

export const log: { seq: number; sql: string; call: number }[] = [
  { seq: 1, call: 0, sql: "CREATE TABLE IF NOT EXISTS todos (done BOOL, id STRING, title STRING)" },
  { seq: 2, call: 1, sql: "DELETE FROM todos WHERE id = 't1'" },
  { seq: 3, call: 1, sql: "INSERT INTO todos (done, id, title) VALUES (FALSE, 't1', 'Ship extension sync')" },
  { seq: 4, call: 2, sql: "DELETE FROM todos WHERE id = 't2'" },
  { seq: 5, call: 2, sql: "INSERT INTO todos (done, id, title) VALUES (FALSE, 't2', 'Write release notes')" },
  { seq: 6, call: 3, sql: "DELETE FROM todos WHERE id = 't1'" },
  { seq: 7, call: 3, sql: "INSERT INTO todos (done, id, title) VALUES (TRUE, 't1', 'Ship extension sync')" },
  { seq: 8, call: 4, sql: "DELETE FROM todos WHERE done = TRUE" },
];

export const calls = [
  "GitDb.open({ syncSchema: true, tables: [Todo] })",
  'todos.upsert({ id: "t1", done: false, … })',
  'todos.upsert({ id: "t2", done: false, … })',
  'todos.upsert({ id: "t1", done: true, … })',
  "todos.deleteWhere({ done: true })",
];

export const seg = (n: number) => n.toString().padStart(20, "0");

export const quickPlain = `import {
  defineTable,
  GitDb,
  GitHubFetchPlaintextStore,
} from "@3xhaust/gitdb/browser"
import { z } from "zod"

const Todo = defineTable({
  name: "todos",
  primaryKey: "id",
  columns: { done: "BOOL", id: "STRING", title: "STRING" },
  indexes: [{ columns: ["done"], name: "todos_done_idx" }],
  row: z.object({ id: z.string(), title: z.string(), done: z.boolean() }),
})

const db = await GitDb.open({
  store: new GitHubFetchPlaintextStore({
    owner: "your-github-user",
    repo: "my-extension-db",
    branch: "main",
    prefix: "gitdb/v1",
    token: userProvidedGithubToken,
  }),
  syncSchema: true,
  tables: [Todo],
})

const todos = db.table(Todo)
await todos.upsert({ done: false, id: "t1", title: "Ship extension sync" })
const openTodos = await todos.select({ done: false })`;

export const quickEnc = `import {
  createWebAesGcmCipher,
  GitDb,
  GitHubFetchEncryptedStore,
} from "@3xhaust/gitdb/browser"

const cipher = await createWebAesGcmCipher(base64UrlEncoded32ByteKey)

const db = await GitDb.open({
  store: new GitHubFetchEncryptedStore(
    {
      owner: "your-github-user",
      repo: "my-private-db",
      branch: "main",
      prefix: "gitdb/v1",
      token: userProvidedGithubToken,
    },
    cipher,
  ),
})`;

export const quickCli = `# 32바이트 키 만들기
gitdb keygen

# 저장소 상태 확인
GITDB_ENCRYPTION=off GITDB_ROOT=.gitdb gitdb check

# SQL 한 줄 실행
GITDB_ENCRYPTION=off GITDB_ROOT=.gitdb \\
  gitdb query "CREATE TABLE todos (id STRING, title STRING)"`;

export const quickCliEn = quickCli
  .replace("# 32바이트 키 만들기", "# Make a 32-byte key")
  .replace("# 저장소 상태 확인", "# Check a configured store")
  .replace("# SQL 한 줄 실행", "# Run one SQL statement");

export const manifestJson = `{
  "version": 2,
  "sequence": 8,
  "createdAt": "2026-12-11T05:55:31.069Z",
  "updatedAt": "2026-12-11T05:55:31.439Z",
  "logSegments": [
    "00000000000000000001",
    "…",
    "00000000000000000008"
  ]
}`;

export const logJson = `{
  "at": "2026-12-11T05:55:31.195Z",
  "sequence": 3,
  "sql": "INSERT INTO todos (done, id, title) VALUES (FALSE, 't1', 'Ship extension sync')"
}`;

export const encManifest =
  "WsXpqgFqyFC4C2T-5wmUoCWkK7IdqakHyXlkgVH0V53uAtLhpfjyFxqXS47o7sH0Li5govTl8b_6EPggb75_MmRqLl2FwMBDKhV_KlwENaz_Xb-tyaD4Zy9Lqu8ZetBPuKHJHZ0x6SC4-OaCwCHfS1pluv4WB-9NlRrhkfVGAtHDR0zvv39HyXhvSYueGhm69KjU3NhpxmVyyRYluDf8X9ZT3SQ0w5ZU53ahBrxgrallZlRu4w0KYsG9eMLaYvj0lv7H4BaGiC20VbGnXvmrVleMe1aZPPaJSfsloClFcp-KjPrMwEDhGMgmglyOdH5jVsIF5ZRo3Qk";

export const encBlob =
  "aNZmRnbFHDKvRvyjt5M7zLI3QQ91MWy0p8mFaC-8odKi8BT7A8hBq7bfnbnD0aWxQQATZSUixQtf10gsp5mS64w51lom4RfoW6w4VKFVpwnNXi807GQdD2wLITuHw4GRXAkv3-5UqhJtVrZGSS_AsOl6rCVCbHI3lDshv_w9-1XvEDV0_GLMpx1EYugklyFj";

export type Mode = "local" | "localEnc" | "gh" | "ghEnc";

export const bench = {
  date: "2026-06-15",
  machine: "Apple M5 · Node v24.11.0",
  localRows: 250,
  ghRows: 25,
  ops: [
    { ko: "넣기", en: "Insert", t: { local: 1048.42, localEnc: 2398.01, gh: 4819.2, ghEnc: 2478.51 } },
    { ko: "한 팀만 조회", en: "Select one team", t: { local: 0.63, localEnc: 0.48, gh: 2502.74, ghEnc: 12698.05 } },
    { ko: "팀과 조인", en: "Join to teams", t: { local: 1.87, localEnc: 0.72, gh: 2598.04, ghEnc: 12338.65 } },
    { ko: "한 팀만 삭제", en: "Delete one team", t: { local: 26.65, localEnc: 21.54, gh: 7359.05, ghEnc: 14208.38 } },
  ] as { ko: string; en: string; t: Record<Mode, number> }[],
};
