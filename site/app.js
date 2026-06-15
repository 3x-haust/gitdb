const numberFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
})

const emptyBenchmarkData = {
  comparisons: [],
  current: { metadata: null },
  scenarios: [],
}

render(await loadBenchmark())

async function loadBenchmark() {
  try {
    const response = await fetch("./benchmark.json", { cache: "no-store" })
    if (!response.ok) {
      return emptyBenchmarkData
    }
    return await response.json()
  } catch {
    return emptyBenchmarkData
  }
}

function render(data) {
  const scenarios = data.scenarios ?? []
  const comparisons = data.comparisons ?? []
  const local = findScenario(scenarios, "local-plaintext")
  const upsertSingle = findScenario(scenarios, "table-upsert-single")
  const insertMany = findScenario(scenarios, "table-insert-many")
  const indexed = findScenario(scenarios, "table-indexed-lookup")
  setText("hero-raw-wps", formatNumber(local?.writesPerSecond))
  setText(
    "hero-bulk-delta",
    formatRatio(insertMany?.writesPerSecond, upsertSingle?.writesPerSecond),
  )
  setText(
    "hero-index-ms",
    indexed?.joinMs === undefined ? "n/a" : `${formatNumber(indexed.joinMs)} ms`,
  )
  setText("benchmark-meta", metadataText(data.current?.metadata))
  renderComparisons(comparisons)
  renderRows(scenarios)
  renderBars(scenarios)
}

function renderComparisons(comparisons) {
  const target = document.getElementById("comparison-grid")
  if (target === null) {
    return
  }
  target.replaceChildren()
  for (const item of comparisons.slice(0, 3)) {
    const node = document.createElement("article")
    node.className = "comparison"
    node.append(smallText(item.scenario))
    node.append(strongText(formatPercent(item.writesPerSecondChangePct)))
    node.append(smallText(`previous ${formatNumber(item.baseline?.writesPerSecond)} w/s`))
    target.append(node)
  }
}

function renderRows(scenarios) {
  const target = document.getElementById("benchmark-rows")
  if (target === null) {
    return
  }
  target.replaceChildren()
  if (scenarios.length === 0) {
    const row = document.createElement("tr")
    row.append(tableCell("Benchmark evidence pending", "left"))
    row.append(tableCell("n/a"))
    row.append(tableCell("n/a"))
    row.append(tableCell("n/a"))
    row.append(tableCell("n/a"))
    target.append(row)
    return
  }
  for (const item of scenarios) {
    const row = document.createElement("tr")
    row.append(tableCell(item.label, "left"))
    row.append(tableCell(formatNumber(item.writesPerSecond)))
    row.append(tableCell(`${formatNumber(item.writeMs)} ms`))
    row.append(tableCell(`${formatNumber(item.joinMs)} ms`))
    row.append(tableCell(`${formatNumber(item.reopenMs)} ms`))
    target.append(row)
  }
}

function renderBars(scenarios) {
  const target = document.getElementById("chart-bars")
  if (target === null) {
    return
  }
  target.replaceChildren()
  const max = scenarios.reduce(
    (value, scenario) => Math.max(value, scenario.writesPerSecond ?? 0),
    0,
  )
  if (max === 0) {
    target.append(smallText("Benchmark evidence pending."))
    return
  }
  for (const item of scenarios) {
    target.append(barRow(item, max))
  }
}

function barRow(item, max) {
  const row = document.createElement("div")
  row.className = "bar-row"

  const label = document.createElement("div")
  label.className = "bar-label"
  label.append(smallText(item.label))
  label.append(smallText(`${formatNumber(item.writesPerSecond)} w/s`))

  const track = document.createElement("div")
  track.className = "bar-track"
  track.append(bar(item.key, item.writesPerSecond, max))

  row.append(label)
  row.append(track)
  return row
}

function bar(key, value, max) {
  const element = document.createElement("div")
  element.className = `bar ${barTone(key)}`
  element.style.width = `${Math.max(4, (value / max) * 100)}%`
  return element
}

function barTone(key) {
  if (key === "table-insert-many" || key === "table-indexed-lookup") {
    return "accent"
  }
  if (key === "table-upsert-single" || key === "table-insert") {
    return "slow"
  }
  return "current"
}

function tableCell(value, align = "right") {
  const cell = document.createElement("td")
  cell.textContent = value
  if (align === "left") {
    cell.style.textAlign = "left"
  }
  return cell
}

function smallText(value) {
  const element = document.createElement("span")
  element.textContent = value
  return element
}

function strongText(value) {
  const element = document.createElement("strong")
  element.textContent = value
  return element
}

function setText(id, value) {
  const element = document.getElementById(id)
  if (element !== null) {
    element.textContent = value
  }
}

function findScenario(scenarios, key) {
  return scenarios.find((scenario) => scenario.key === key)
}

function metadataText(metadata) {
  if (metadata === null || metadata === undefined) {
    return "Benchmark metadata unavailable."
  }
  return `${metadata.rows} rows, ${metadata.node}, ${metadata.platform}/${metadata.arch}, repeat ${metadata.repeatCount}, warmup ${metadata.warmupCount}.`
}

function formatNumber(value) {
  return typeof value === "number" ? numberFormatter.format(value) : "n/a"
}

function formatRatio(after, before) {
  return typeof after === "number" && typeof before === "number" && before > 0
    ? `${numberFormatter.format(after / before)}x`
    : "n/a"
}

function formatPercent(value) {
  return typeof value === "number"
    ? `${value >= 0 ? "+" : ""}${numberFormatter.format(value)}%`
    : "n/a"
}
