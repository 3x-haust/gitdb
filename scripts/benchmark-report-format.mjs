export function formatComparisonMarkdown(evidence) {
  const lines = [
    "| Scenario | Previous writes/s | Current writes/s | Change | Write ms change | Join ms change |",
    "| --- | ---: | ---: | ---: | ---: | ---: |",
  ]
  for (const item of evidence.comparisons) {
    lines.push(
      `| ${item.scenario} | ${fixed(item.baseline.writesPerSecond)} | ${fixed(item.current.writesPerSecond)} | ${formatPct(item.writesPerSecondChangePct)} | ${formatPct(item.writeMsChangePct)} | ${formatPct(item.joinMsChangePct)} |`,
    )
  }
  if (evidence.operations.length > 0) {
    lines.push("")
    lines.push("| Mode | Operation | Data rows | Rows returned/changed | Time ms |")
    lines.push("| --- | --- | ---: | ---: | ---: |")
    for (const item of evidence.operations) {
      lines.push(
        `| ${item.mode} | ${item.operation} | ${item.rows} | ${item.resultRows} | ${fixed(item.timeMs)} |`,
      )
    }
  }
  if (evidence.current.metadata !== null) {
    lines.push("")
    lines.push(formatRuntimeMetadata(evidence.current.metadata))
  }
  return `${lines.join("\n")}\n`
}

function formatPct(value) {
  return value === null ? "n/a" : `${value >= 0 ? "+" : ""}${fixed(value)}%`
}

function formatRuntimeMetadata(metadata) {
  const node = metadata.node ?? "unknown node"
  const platform = metadata.platform ?? "unknown platform"
  const arch = metadata.arch ?? "unknown arch"
  const repeat = metadata.repeatCount ?? "unknown"
  const warmup = metadata.warmupCount ?? "unknown"
  return `Runtime: ${node} on ${platform}/${arch}; repeat=${repeat}, warmup=${warmup}`
}

function fixed(value) {
  return value.toFixed(2)
}
