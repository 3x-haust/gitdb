# GitDB Benchmarks

Benchmarks separate local execution from remote durability. Queries and planning
run in the local runtime; GitHub is a durable sync and audit layer, not the
per-query hot path.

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

Optional live GitHub storage benchmarking remains credential-gated:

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
| local plaintext transaction batch | 250 | 1569.75 | 159.26 | 8.77 | 166.59 |
| local encrypted transaction batch | 250 | 2067.14 | 120.94 | 0.69 | 40.60 |
| orm save() single transactions | 250 | 9728.13 | 25.70 | 0.29 | 122.59 |
| orm insert() single transactions | 250 | 7883.98 | 31.71 | 0.21 | 48.43 |
| orm insertMany bulk transaction | 250 | 1270.77 | 196.73 | 0.19 | 75.81 |
| orm saveMany bulk transaction | 250 | 2918.09 | 85.67 | 0.13 | 148.51 |
| orm indexed equality lookup | 250 | 1404.37 | 178.02 | 0.11 | 61.00 |
| local plaintext reopen checkpoint | 250 | 1289.81 | 193.83 | 2.79 | 320.73 |
| local plaintext compaction | 250 | 121.74 | 2053.54 | 0.74 | 24.09 |

## Previous Baseline Comparison

The same-row previous runtime baseline is stored in
`docs/BENCHMARK_BASELINE.json`. Current comparison:

| Scenario | Previous writes/s | Current writes/s | Change | Write ms change | Query ms change |
| --- | ---: | ---: | ---: | ---: | ---: |
| local plaintext transaction batch | 173.14 | 159.26 | -8.02% | -8.72% | +73.40% |
| local encrypted transaction batch | 328.09 | 120.94 | -63.14% | -171.28% | +83.92% |
| orm indexed equality lookup | 46.49 | 178.02 | +282.91% | +73.88% | +91.82% |

The headline improvement is the first-party ORM path: indexed lookup plus bulk
write setup now runs at 178.02 writes/s, a 3.83x speedup over the previous ORM
baseline. Local plaintext write throughput is slightly below the previous raw
baseline in this run, while query latency is still much lower. Local encrypted
write throughput is currently slower than the older baseline because encryption
still writes per-segment ciphertext; query and reopen latency improved, and
encrypted compaction remains future work.

## Bulk API Delta

The single-row APIs remain in the benchmark because they show the cost of
committing every row independently:

| Path | Writes/s | Compared with save() |
| --- | ---: | ---: |
| `save()` per row | 25.70 | 1.00x |
| `insert()` per row | 31.71 | 1.23x |
| `insertMany()` | 196.73 | 7.66x |
| `saveMany()` | 85.67 | 3.33x |

For application code, prefer `insertMany()` and `saveMany()` when a workflow can
commit a logical batch as one transaction.

## How To Read The Numbers

- `writeMs` is the time spent on the scenario's write or maintenance operation.
- `writesPerSecond` normalizes `rows / writeMs`.
- `Query ms` is a join for engine scenarios and an indexed equality lookup for
  ORM/index scenarios.
- `reopenMs` measures a fresh runtime opening the committed store and running
  the validation query.
- The benchmark runner emits JSON metadata for Node, platform, CPU, repeat
  count, warmup count, and row count.

## Benchmark Gate

`benchmark:gate` validates:

- local plaintext transaction batch
- local encrypted transaction batch
- ORM single-row `save()`
- ORM single-row `insert()`
- ORM `insertMany()`
- ORM `saveMany()`
- indexed equality lookup
- reopen checkpoint
- compaction

It also validates positive finite numeric fields, conservative latency
thresholds, and repeat metadata when a JSON evidence envelope is provided.
