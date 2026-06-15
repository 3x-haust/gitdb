import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createGitDbDataSource, defineEntity, LocalPlaintextStore } from "../../dist/src/index.js"

const Team = defineEntity({
  columns: {
    id: "STRING",
    name: "STRING",
  },
  primaryKey: "id",
  tableName: "teams",
})

const Person = defineEntity({
  columns: {
    id: "STRING",
    name: "STRING",
    team_id: "STRING",
  },
  indexes: [{ columns: ["team_id"], name: "people_team_id_idx" }],
  primaryKey: "id",
  tableName: "people",
})

const root = await mkdtemp(join(tmpdir(), "gitdb-api-local-"))

try {
  const entities = [Team, Person]
  const dataSource = await createGitDbDataSource({
    entities,
    store: new LocalPlaintextStore({ root }),
    synchronize: true,
  })

  const teams = dataSource.getRepository(Team)
  const people = dataSource.getRepository(Person)

  await teams.insertMany([
    { id: "t1", name: "Storage" },
    { id: "t2", name: "Runtime" },
  ])
  await people.insertMany([
    { id: "p1", name: "Lin", team_id: "t1" },
    { id: "p2", name: "Ada", team_id: "t2" },
    { id: "p3", name: "Grace", team_id: "t1" },
  ])
  await people.saveMany([{ id: "p2", name: "Ada Lovelace", team_id: "t2" }])

  const joined = await dataSource.query(
    "SELECT people.name AS person, teams.name AS team FROM people JOIN teams ON people.team_id = teams.id",
  )
  const reopened = await createGitDbDataSource({
    entities,
    store: new LocalPlaintextStore({ root }),
    synchronize: false,
  })

  const summary = {
    example: "api-local",
    joined,
    mode: "local-plaintext",
    reopenedPeople: await reopened.getRepository(Person).find({ where: { team_id: "t1" } }),
    status: "ok",
  }
  process.stdout.write(`${JSON.stringify(summary, null, 2)}\n`)
} finally {
  await rm(root, { force: true, recursive: true })
}
