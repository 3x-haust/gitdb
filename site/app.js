import { benchmarkLabels, benchmarkModes, content, languages, operationLabels } from "./content.js"

const DEFAULT_LANGUAGE = "en"
const STORAGE_KEY = "gitdb-language"

let activeLanguage = resolveInitialLanguage()
let benchmarkData = {
  comparisons: [],
  current: { metadata: null },
  scenarios: [],
}

bindLanguageSwitch()
applyLanguage()
benchmarkData = await loadBenchmark()
render(benchmarkData)

async function loadBenchmark() {
  try {
    const response = await fetch("./benchmark.json", { cache: "no-store" })
    if (!response.ok) {
      return benchmarkData
    }
    return await response.json()
  } catch (error) {
    console.warn("Benchmark evidence unavailable", error)
    return benchmarkData
  }
}

function bindLanguageSwitch() {
  for (const button of document.querySelectorAll("[data-language-option]")) {
    button.addEventListener("click", () => {
      const language = button.getAttribute("data-language-option")
      if (isLanguage(language)) {
        setLanguage(language)
      }
    })
  }
}

function setLanguage(language) {
  activeLanguage = language
  storeLanguage(language)
  const url = new URL(window.location.href)
  url.searchParams.set("lang", language)
  window.history.replaceState(null, "", url)
  applyLanguage()
  render(benchmarkData)
}

function applyLanguage() {
  const pageContent = activeContent()
  document.documentElement.lang = activeLanguage
  document.title = pageContent.title
  document.documentElement.style.setProperty(
    "--matrix-boundary-label",
    JSON.stringify(pageContent.matrixBoundaryLabel),
  )
  document.documentElement.style.setProperty(
    "--matrix-guarantee-label",
    JSON.stringify(pageContent.matrixGuaranteeLabel),
  )

  const description = document.getElementById("meta-description")
  if (description !== null) {
    description.setAttribute("content", pageContent.description)
  }

  for (const element of document.querySelectorAll("[data-i18n]")) {
    const key = element.getAttribute("data-i18n")
    const value = key === null ? undefined : pageContent.copy[key]
    if (value !== undefined) {
      element.textContent = value
    }
  }

  for (const element of document.querySelectorAll("[data-i18n-aria-label]")) {
    const key = element.getAttribute("data-i18n-aria-label")
    const value = key === null ? undefined : pageContent.copy[key]
    if (value !== undefined) {
      element.setAttribute("aria-label", value)
    }
  }

  for (const button of document.querySelectorAll("[data-language-option]")) {
    button.setAttribute(
      "aria-pressed",
      String(button.getAttribute("data-language-option") === activeLanguage),
    )
  }
}

function render(data) {
  const scenarios = data.scenarios ?? []
  const comparisons = data.comparisons ?? []
  const local = findScenario(scenarios, "local-plaintext")
  const githubPlaintext = findScenario(scenarios, "github-plaintext")
  const upsertSingle = findScenario(scenarios, "table-upsert-single")
  const insertMany = findScenario(scenarios, "table-insert-many")
  const indexed = findScenario(scenarios, "table-indexed-lookup")
  setText("hero-raw-wps", formatNumber(githubPlaintext?.writesPerSecond ?? local?.writesPerSecond))
  setText(
    "hero-bulk-delta",
    formatRatio(insertMany?.writesPerSecond, upsertSingle?.writesPerSecond),
  )
  setText(
    "hero-index-ms",
    indexed?.joinMs === undefined ? "n/a" : `${formatNumber(indexed.joinMs)} ms`,
  )
  setText("benchmark-meta", metadataText(data.current?.metadata))
  renderOperations(data.operations ?? [])
  renderComparisons(comparisons, scenarios)
  renderRows(scenarios)
  renderBars(scenarios)
}

function renderOperations(operations) {
  const target = document.getElementById("operation-rows")
  if (target === null) {
    return
  }
  target.replaceChildren()
  if (operations.length === 0) {
    const row = document.createElement("tr")
    row.append(tableCell(activeContent().benchmarkPending, "left"))
    row.append(tableCell("n/a"))
    row.append(tableCell("n/a"))
    row.append(tableCell("n/a"))
    row.append(tableCell("n/a"))
    target.append(row)
    return
  }
  for (const item of operations) {
    const row = document.createElement("tr")
    row.append(tableCell(operationModeLabel(item), "left"))
    row.append(tableCell(operationLabel(item), "left"))
    row.append(tableCell(rowCountLabel(item.rows)))
    row.append(tableCell(rowCountLabel(item.resultRows)))
    row.append(tableCell(`${formatNumber(item.timeMs)} ms`))
    target.append(row)
  }
}

function renderComparisons(comparisons, scenarios) {
  const target = document.getElementById("comparison-grid")
  if (target === null) {
    return
  }
  target.replaceChildren()
  for (const item of comparisons.slice(0, 3)) {
    const node = document.createElement("article")
    node.className = "comparison"
    node.append(smallText(comparisonLabel(item, scenarios)))
    node.append(strongText(formatPercent(item.writesPerSecondChangePct)))
    node.append(smallText(previousBenchmarkText(item.baseline?.writesPerSecond)))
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
    row.append(tableCell(activeContent().benchmarkPending, "left"))
    row.append(tableCell("n/a"))
    row.append(tableCell("n/a"))
    row.append(tableCell("n/a"))
    row.append(tableCell("n/a"))
    target.append(row)
    return
  }
  for (const item of scenarios) {
    const row = document.createElement("tr")
    row.append(tableCell(scenarioLabel(item), "left"))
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
    target.append(smallText(activeContent().benchmarkPending))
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
  label.append(smallText(scenarioLabel(item)))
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

function comparisonLabel(item, scenarios) {
  const scenario = scenarios.find((candidate) => candidate.label === item.scenario)
  return scenario === undefined ? item.scenario : scenarioLabel(scenario)
}

function scenarioLabel(item) {
  return benchmarkLabels[activeLanguage]?.[item.key] ?? item.label
}

function operationModeLabel(item) {
  return benchmarkModes[activeLanguage]?.[item.mode] ?? item.mode
}

function operationLabel(item) {
  return operationLabels[activeLanguage]?.[item.key] ?? item.operation
}

function rowCountLabel(value) {
  return typeof value === "number" ? formatTemplate(activeContent().rowCount, { value }) : "n/a"
}

function metadataText(metadata) {
  if (metadata === null || metadata === undefined) {
    return activeContent().benchmarkUnavailable
  }
  const template =
    metadata.githubNetwork === true
      ? activeContent().benchmarkMetaGithub
      : activeContent().benchmarkMeta
  return formatTemplate(template, metadata)
}

function previousBenchmarkText(value) {
  return formatTemplate(activeContent().previousBenchmark, {
    value: formatNumber(value),
  })
}

function formatNumber(value) {
  return typeof value === "number"
    ? new Intl.NumberFormat(activeContent().locale, {
        maximumFractionDigits: 2,
        minimumFractionDigits: 0,
      }).format(value)
    : "n/a"
}

function formatRatio(after, before) {
  return typeof after === "number" && typeof before === "number" && before > 0
    ? `${formatNumber(after / before)}x`
    : "n/a"
}

function formatPercent(value) {
  return typeof value === "number" ? `${value >= 0 ? "+" : ""}${formatNumber(value)}%` : "n/a"
}

function formatTemplate(template, values) {
  return template.replace(/\{([a-zA-Z]+)\}/g, (_match, key) => String(values[key] ?? "n/a"))
}

function activeContent() {
  return content[activeLanguage]
}

function resolveInitialLanguage() {
  const urlLanguage = new URLSearchParams(window.location.search).get("lang")
  if (isLanguage(urlLanguage)) {
    return urlLanguage
  }
  const stored = storedLanguage()
  if (isLanguage(stored)) {
    return stored
  }
  return navigator.language.startsWith("ko") ? "ko" : DEFAULT_LANGUAGE
}

function isLanguage(value) {
  return typeof value === "string" && languages.includes(value)
}

function storedLanguage() {
  try {
    return window.localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

function storeLanguage(language) {
  try {
    window.localStorage.setItem(STORAGE_KEY, language)
  } catch {
    return
  }
}
