const scenarioLabels = {
  compaction: "로그 정리",
  "github-encrypted": "GitHub 암호화 저장",
  "github-plaintext": "GitHub 비암호화 저장",
  "local-encrypted": "로컬 암호화 저장",
  "local-plaintext": "로컬 비암호화 저장",
  reopen: "다시 열기",
  "table-indexed-lookup": "index 조회",
  "table-insert": "insert single",
  "table-insert-many": "insertMany batch",
  "table-upsert-many": "upsertMany batch",
  "table-upsert-single": "upsert single",
}

const modeLabels = {
  encrypted: "암호화",
  "github encrypted": "GitHub 암호화",
  "github plaintext": "GitHub 비암호화",
  plaintext: "비암호화",
}

const operationLabels = {
  "encrypted-delete-filter": "한 팀의 데이터 삭제",
  "encrypted-insert-batch": "한 번에 데이터 넣기",
  "encrypted-join": "사람과 팀 join",
  "encrypted-select-filter": "한 팀의 데이터 조회",
  "github encrypted-delete-filter": "GitHub에서 한 팀의 데이터 삭제",
  "github encrypted-insert-batch": "GitHub에 데이터 넣기",
  "github encrypted-join": "GitHub에서 읽은 뒤 join",
  "github encrypted-select-filter": "GitHub에서 한 팀의 데이터 조회",
  "github plaintext-delete-filter": "GitHub에서 한 팀의 데이터 삭제",
  "github plaintext-insert-batch": "GitHub에 데이터 넣기",
  "github plaintext-join": "GitHub에서 읽은 뒤 join",
  "github plaintext-select-filter": "GitHub에서 한 팀의 데이터 조회",
  "plaintext-delete-filter": "한 팀의 데이터 삭제",
  "plaintext-insert-batch": "한 번에 데이터 넣기",
  "plaintext-join": "사람과 팀 join",
  "plaintext-select-filter": "한 팀의 데이터 조회",
}

const benchmark = await loadBenchmark()
renderBenchmark(benchmark)

async function loadBenchmark() {
  try {
    const response = await fetch("./benchmark.json", { cache: "no-store" })
    if (!response.ok) {
      return emptyBenchmark()
    }
    return await response.json()
  } catch (error) {
    console.warn("benchmark evidence unavailable", error)
    return emptyBenchmark()
  }
}

function emptyBenchmark() {
  return { current: { metadata: null }, operations: [], scenarios: [] }
}

function renderBenchmark(data) {
  const scenarios = Array.isArray(data.scenarios) ? data.scenarios : []
  const operations = Array.isArray(data.operations) ? data.operations : []
  renderHeroMetrics(scenarios)
  renderMetadata(data.current?.metadata)
  renderOperations(operations)
  renderScenarios(scenarios)
  renderBars(scenarios)
}

function renderHeroMetrics(scenarios) {
  const github = findScenario(scenarios, "github-plaintext")
  const upsert = findScenario(scenarios, "table-upsert-single")
  const batch = findScenario(scenarios, "table-insert-many")
  const indexed = findScenario(scenarios, "table-indexed-lookup")
  setText("hero-github-writes", formatNumber(github?.writesPerSecond))
  setText("hero-bulk-ratio", formatRatio(batch?.writesPerSecond, upsert?.writesPerSecond))
  setText("hero-index-ms", formatMs(indexed?.joinMs))
}

function renderMetadata(metadata) {
  if (metadata === null || metadata === undefined) {
    setText("benchmark-meta", "벤치마크 데이터를 불러오지 못했습니다.")
    return
  }
  const localRows = metadata.rows ?? "n/a"
  const githubRows = metadata.githubRows ?? "n/a"
  const runtime = [metadata.node, metadata.platform, metadata.arch].filter(Boolean).join(", ")
  setText(
    "benchmark-meta",
    `Local ${localRows} rows, live GitHub ${githubRows} rows, ${runtime}, 반복 ${metadata.repeatCount ?? "n/a"}.`,
  )
}

function renderOperations(operations) {
  const target = document.getElementById("operation-rows")
  if (target === null) {
    return
  }
  target.replaceChildren()
  if (operations.length === 0) {
    target.append(emptyRow("작업별 벤치마크를 불러오는 중입니다.", 5))
    return
  }
  for (const operation of operations) {
    const row = document.createElement("tr")
    row.append(cell(modeLabels[operation.mode] ?? operation.mode, "left"))
    row.append(cell(operationLabels[operation.key] ?? operation.operation, "left"))
    row.append(cell(rowCount(operation.rows)))
    row.append(cell(rowCount(operation.resultRows)))
    row.append(cell(formatMs(operation.timeMs)))
    target.append(row)
  }
}

function renderScenarios(scenarios) {
  const target = document.getElementById("scenario-rows")
  if (target === null) {
    return
  }
  target.replaceChildren()
  if (scenarios.length === 0) {
    target.append(emptyRow("시나리오별 벤치마크를 불러오는 중입니다.", 5))
    return
  }
  for (const scenario of scenarios) {
    const row = document.createElement("tr")
    row.append(cell(scenarioLabels[scenario.key] ?? scenario.label, "left"))
    row.append(cell(`${formatNumber(scenario.writesPerSecond)} w/s`))
    row.append(cell(formatMs(scenario.writeMs)))
    row.append(cell(formatMs(scenario.joinMs)))
    row.append(cell(formatMs(scenario.reopenMs)))
    target.append(row)
  }
}

function renderBars(scenarios) {
  const target = document.getElementById("scenario-bars")
  if (target === null) {
    return
  }
  target.replaceChildren()
  const max = scenarios.reduce(
    (current, scenario) => Math.max(current, scenario.writesPerSecond),
    0,
  )
  if (max === 0) {
    target.append(textNode("처리량 데이터를 불러오는 중입니다."))
    return
  }
  for (const scenario of scenarios) {
    const row = document.createElement("div")
    const label = document.createElement("div")
    const track = document.createElement("div")
    const bar = document.createElement("div")
    label.className = "bar-label"
    track.className = "bar-track"
    bar.className = `bar ${barTone(scenario.key)}`
    bar.style.width = `${Math.max(4, (scenario.writesPerSecond / max) * 100)}%`
    label.append(textNode(scenarioLabels[scenario.key] ?? scenario.label))
    label.append(textNode(`${formatNumber(scenario.writesPerSecond)} w/s`))
    track.append(bar)
    row.append(label)
    row.append(track)
    target.append(row)
  }
}

function barTone(key) {
  if (key === "compaction" || key === "table-indexed-lookup") {
    return "fast"
  }
  if (key === "github-plaintext" || key === "github-encrypted" || key === "table-upsert-single") {
    return "slow"
  }
  return ""
}

function findScenario(scenarios, key) {
  return scenarios.find((scenario) => scenario.key === key)
}

function cell(value, align = "right") {
  const element = document.createElement("td")
  element.textContent = value
  if (align === "left") {
    element.style.textAlign = "left"
  }
  return element
}

function emptyRow(message, span) {
  const row = document.createElement("tr")
  const element = cell(message, "left")
  element.colSpan = span
  row.append(element)
  return row
}

function textNode(value) {
  const element = document.createElement("span")
  element.textContent = value
  return element
}

function setText(id, value) {
  const target = document.getElementById(id)
  if (target !== null) {
    target.textContent = value
  }
}

function rowCount(value) {
  return typeof value === "number" ? `${formatNumber(value)} rows` : "n/a"
}

function formatMs(value) {
  return typeof value === "number" ? `${formatNumber(value)} ms` : "n/a"
}

function formatRatio(after, before) {
  return typeof after === "number" && typeof before === "number" && before > 0
    ? `${formatNumber(after / before)}x`
    : "n/a"
}

function formatNumber(value) {
  return typeof value === "number"
    ? new Intl.NumberFormat("ko-KR", { maximumFractionDigits: 2 }).format(value)
    : "n/a"
}
