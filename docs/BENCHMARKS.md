# GitDB Benchmarks

Benchmarks answer one practical question: when GitDB has a small database open,
how long do common operations take?

The operation table is the easiest place to start. It measures plaintext and
encrypted stores with the same 250-row dataset, then times insert, filtered
select, join, and filtered delete. GitHub-backed writes add network time because
they become commits; these local numbers show the client runtime cost before
that network round trip.

## Commands

Run the current local benchmark:

```bash
GITDB_BENCH_ROWS=250 corepack pnpm benchmark:evaluate
```

Refresh website JSON and Markdown comparison evidence:

```bash
GITDB_BENCH_ROWS=250 corepack pnpm benchmark:compare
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

Optional live GitHub database benchmarking remains credential-gated:

```bash
GITDB_BENCH_GITHUB_ROWS=8 corepack pnpm benchmark:github
```

## Current Evidence

Captured on 2026-06-15 KST with:

```bash
GITDB_BENCH_ROWS=250 corepack pnpm benchmark:compare
```

Runtime metadata:

| Field | Value |
| --- | --- |
| Node | v24.11.0 |
| Platform | darwin arm64 |
| CPU | Apple M5 |
| Repeat | 1 |
| Warmup | 0 |

| Scenario | Rows | Write ms | Writes/s | Query ms | Reopen ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| local plaintext transaction batch | 250 | 1223.22 | 204.38 | 5.76 | 50.99 |
| local encrypted transaction batch | 250 | 2234.08 | 111.90 | 2.09 | 49.07 |
| table upsert() single transactions | 250 | 9363.28 | 26.70 | 0.48 | 91.75 |
| table insert() single transactions | 250 | 8148.12 | 30.68 | 0.18 | 49.34 |
| table insertMany bulk transaction | 250 | 964.60 | 259.17 | 0.10 | 64.77 |
| table upsertMany bulk transaction | 250 | 2310.09 | 108.22 | 0.24 | 91.70 |
| table indexed equality lookup | 250 | 973.04 | 256.93 | 0.18 | 61.81 |
| local plaintext reopen checkpoint | 250 | 996.78 | 250.81 | 0.81 | 36.83 |
| local plaintext compaction | 250 | 112.88 | 2214.73 | 0.75 | 24.24 |

## Operation Timings

These are the most direct numbers for readers who want to know "how long does
this call take?"

| Mode | Operation | Data rows | Rows returned/changed | Time ms |
| --- | --- | ---: | ---: | ---: |
| plaintext | insert rows in one transaction | 250 | 250 | 932.04 |
| plaintext | select one team's rows | 250 | 25 | 0.19 |
| plaintext | join people to teams | 250 | 250 | 2.19 |
| plaintext | delete one team's rows | 250 | 25 | 25.67 |
| encrypted | insert rows in one transaction | 250 | 250 | 2257.36 |
| encrypted | select one team's rows | 250 | 25 | 0.07 |
| encrypted | join people to teams | 250 | 250 | 1.01 |
| encrypted | delete one team's rows | 250 | 25 | 28.08 |

## Previous Baseline Comparison

The same-row previous runtime baseline is stored in
`docs/BENCHMARK_BASELINE.json`. Current comparison:

| Scenario | Previous writes/s | Current writes/s | Change | Write ms change | Query ms change |
| --- | ---: | ---: | ---: | ---: | ---: |
| local plaintext transaction batch | 173.14 | 204.38 | +18.04% | +15.28% | +82.53% |
| local encrypted transaction batch | 328.09 | 111.90 | -65.89% | -193.19% | +51.45% |
| table indexed equality lookup | 46.49 | 256.93 | +452.65% | +81.90% | +86.23% |

The main product takeaway is still simple: batch writes are the path to use, and
queries over an already opened runtime are small local operations. Encrypted
write setup costs more because GitDB seals manifest/log payloads, while
encrypted select and join after open stay in the same local runtime path.

## Bulk API Delta

The single-row APIs remain in the benchmark because they show the cost of
committing every row independently:

| Path | Writes/s | Compared with upsert() |
| --- | ---: | ---: |
| `upsert()` per row | 26.70 | 1.00x |
| `insert()` per row | 30.68 | 1.15x |
| `insertMany()` | 259.17 | 9.71x |
| `upsertMany()` | 108.22 | 4.05x |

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

It also validates positive finite numeric fields, conservative latency
thresholds, and repeat metadata when a JSON evidence envelope is provided.
