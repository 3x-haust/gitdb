# GitDB Benchmarks

Benchmarks answer one practical question: when GitDB has a small database open,
how long do common operations take?

The operation table is the easiest place to start. It measures local plaintext,
local encrypted, live GitHub plaintext, and live GitHub encrypted stores, then
times insert, filtered select, join, and filtered delete. GitHub rows include the
network round trip and Git commit time because the repository is the database.

## Commands

Run the current local benchmark:

```bash
GITDB_BENCH_ROWS=250 corepack pnpm benchmark:evaluate
```

Refresh local website JSON and Markdown comparison evidence:

```bash
GITDB_BENCH_ROWS=250 corepack pnpm benchmark:compare
```

Refresh website evidence with live GitHub network timings:

```bash
GITDB_BENCH_ROWS=250 GITDB_BENCH_GITHUB_ROWS=25 corepack pnpm benchmark:compare:github
```

Run release gates:

```bash
GITDB_BENCH_ROWS=250 corepack pnpm benchmark:gate
GITDB_BENCH_ROWS=1000 corepack pnpm benchmark:gate
```

The 10k-row suite is available for manual investigation, but it is not a quick
CI gate because single-row transaction scenarios intentionally take time:

```bash
GITDB_BENCH_ROWS=10000 corepack pnpm benchmark:gate
```

Run the GitHub-profile evidence gate after refreshing live results:

```bash
corepack pnpm benchmark:gate:github
```

## Current Evidence

Captured on 2026-06-15 KST with:

```bash
GITDB_BENCH_ROWS=250 GITDB_BENCH_GITHUB_ROWS=25 corepack pnpm benchmark:compare:github
```

Live GitHub evidence wrote to
[`3x-haust/gitdb-live-benchmark-db`](https://github.com/3x-haust/gitdb-live-benchmark-db)
under `gitdb/live-benchmark-20260615T052802Z/`.

Runtime metadata:

| Field | Value |
| --- | --- |
| Node | v24.11.0 |
| Platform | darwin arm64 |
| CPU | Apple M5 |
| Repeat | 1 |
| Warmup | 0 |
| Local rows | 250 |
| GitHub rows | 25 |

| Scenario | Rows | Write ms | Writes/s | Query ms | Reopen ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| local plaintext transaction batch | 250 | 1052.05 | 237.63 | 2.45 | 32.18 |
| local encrypted transaction batch | 250 | 2049.45 | 121.98 | 0.72 | 38.05 |
| table upsert() single transactions | 250 | 9382.46 | 26.65 | 0.73 | 87.55 |
| table insert() single transactions | 250 | 8189.76 | 30.53 | 0.17 | 47.95 |
| table insertMany bulk transaction | 250 | 1172.61 | 213.20 | 0.06 | 41.14 |
| table upsertMany bulk transaction | 250 | 2216.96 | 112.77 | 0.16 | 86.97 |
| table indexed equality lookup | 250 | 1135.00 | 220.26 | 0.18 | 65.94 |
| local plaintext reopen checkpoint | 250 | 986.52 | 253.42 | 2.80 | 52.79 |
| local plaintext compaction | 250 | 95.07 | 2629.73 | 0.64 | 20.49 |
| github plaintext tree commits | 25 | 5204.18 | 4.80 | 1.53 | 3075.29 |
| github encrypted tree commits | 25 | 2658.97 | 9.40 | 2.05 | 11653.09 |

## Operation Timings

These are the most direct numbers for readers who want to know "how long does
this call take?"

| Mode | Operation | Data rows | Rows returned/changed | Time ms |
| --- | --- | ---: | ---: | ---: |
| github plaintext | insert rows to GitHub | 25 | 25 | 4819.20 |
| github plaintext | select one team's rows from GitHub | 25 | 3 | 2502.74 |
| github plaintext | join rows after GitHub read | 25 | 25 | 2598.04 |
| github plaintext | delete one team's rows on GitHub | 25 | 3 | 7359.05 |
| github encrypted | insert rows to GitHub | 25 | 25 | 2478.51 |
| github encrypted | select one team's rows from GitHub | 25 | 3 | 12698.05 |
| github encrypted | join rows after GitHub read | 25 | 25 | 12338.65 |
| github encrypted | delete one team's rows on GitHub | 25 | 3 | 14208.38 |
| plaintext | insert rows in one transaction | 250 | 250 | 1048.42 |
| plaintext | select one team's rows | 250 | 25 | 0.63 |
| plaintext | join people to teams | 250 | 250 | 1.87 |
| plaintext | delete one team's rows | 250 | 25 | 26.65 |
| encrypted | insert rows in one transaction | 250 | 250 | 2398.01 |
| encrypted | select one team's rows | 250 | 25 | 0.48 |
| encrypted | join people to teams | 250 | 250 | 0.72 |
| encrypted | delete one team's rows | 250 | 25 | 21.54 |

## Previous Baseline Comparison

The same-row previous runtime baseline is stored in
`docs/BENCHMARK_BASELINE.json`. Current comparison:

| Scenario | Previous writes/s | Current writes/s | Change | Write ms change | Query ms change |
| --- | ---: | ---: | ---: | ---: | ---: |
| local plaintext transaction batch | 173.14 | 237.63 | +37.25% | +27.14% | +92.57% |
| local encrypted transaction batch | 328.09 | 121.98 | -62.82% | -168.96% | +83.39% |
| table indexed equality lookup | 46.49 | 220.26 | +373.79% | +78.89% | +86.37% |

The main product takeaway is simple: GitHub is usable as the durable database
for low-frequency app data, but every live GitHub operation pays API and commit
latency. Keep hot UI reads on an opened database and batch writes when possible.

## Bulk API Delta

The single-row APIs remain in the benchmark because they show the cost of
committing every row independently:

| Path | Writes/s | Compared with upsert() |
| --- | ---: | ---: |
| `upsert()` per row | 26.65 | 1.00x |
| `insert()` per row | 30.53 | 1.15x |
| `insertMany()` | 213.20 | 8.00x |
| `upsertMany()` | 112.77 | 4.23x |

For application code, prefer `insertMany()` and `upsertMany()` when a workflow can
commit a logical batch as one transaction.

## How To Read The Numbers

- `Operation Timings` is the human-readable table: one call shape, one time.
- `writeMs` is the time spent on the scenario's write or maintenance operation.
- `writesPerSecond` normalizes `rows / writeMs`.
- `Query ms` is a join for engine scenarios and an indexed equality lookup for
  indexed table API/index scenarios.
- `reopenMs` measures a fresh runtime opening the committed store and running
  the validation query.
- The benchmark runner emits JSON metadata for Node, platform, CPU, repeat
  count, warmup count, and row count.

## Benchmark Gate

`benchmark:gate` validates:

- local plaintext transaction batch
- local encrypted transaction batch
- indexed table API single-row `upsert()`
- indexed table API single-row `insert()`
- indexed table API `insertMany()`
- indexed table API `upsertMany()`
- indexed equality lookup
- reopen checkpoint
- compaction
- plaintext insert, select, join, and delete operation timings
- encrypted insert, select, join, and delete operation timings

`benchmark:gate:github` validates the same local contract plus:

- live GitHub plaintext scenario
- live GitHub encrypted scenario
- live GitHub plaintext insert, select, join, and delete operation timings
- live GitHub encrypted insert, select, join, and delete operation timings

Both gates validate positive finite numeric fields, conservative latency
thresholds, and repeat metadata when a JSON evidence envelope is provided.
