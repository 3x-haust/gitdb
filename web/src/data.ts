export const GITHUB = "https://github.com/3x-haust/gitdb";
export const NPM = "https://www.npmjs.com/package/@3xhaust/gitdb";
export const DOCS = `${GITHUB}/blob/main/docs`;
export const INSTALL = "npm install @3xhaust/gitdb";

export const openCall = "const db = await GitDb.open({ store, tables: [Todo] })";

export const quickStart = `import { defineTable, GitDb, GitHubFetchPlaintextStore }
  from "@3xhaust/gitdb/browser"
import { z } from "zod"

const Todo = defineTable({
  name: "todos",
  primaryKey: "id",
  columns: { done: "BOOL", id: "STRING", title: "STRING" },
  row: z.object({ id: z.string(), title: z.string(), done: z.boolean() }),
})

const db = await GitDb.open({
  store: new GitHubFetchPlaintextStore({
    owner: "you", repo: "my-app-db", branch: "main",
    prefix: "gitdb/v1", token,
  }),
  syncSchema: true,
  tables: [Todo],
})

await db.table(Todo).insert({ id: "t1", title: "Ship it", done: false })`;

export const bench = {
  date: "2026-06-15",
  machine: "Apple M5",
  localSelectMs: 0.63,
  localRows: 250,
  ghInsertS: 4.8,
  ghRows: 25,
};
