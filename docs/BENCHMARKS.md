# GitDB Benchmarks

Benchmarks measure the GitDB client runtime after state is opened from a store.
GitHub-backed databases are intentionally network-bound on writes because each
commit advances repository history. These numbers are for the local execution
and replay path, not a claim that GitHub behaves like a low-latency OLTP server.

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
| local plaintext transaction batch | 250 | 1438.67 | 173.77 | 5.48 | 66.35 |
| local encrypted transaction batch | 250 | 2173.42 | 115.03 | 0.73 | 41.65 |
| table upsert() single transactions | 250 | 12304.65 | 20.32 | 0.31 | 107.08 |
| table insert() single transactions | 250 | 8435.10 | 29.64 | 0.24 | 53.70 |
| table insertMany bulk transaction | 250 | 1049.41 | 238.23 | 0.13 | 55.53 |
| table upsertMany bulk transaction | 250 | 2409.24 | 103.77 | 0.08 | 76.86 |
| table indexed equality lookup | 250 | 920.12 | 271.70 | 0.08 | 45.93 |
| local plaintext reopen checkpoint | 250 | 1142.73 | 218.77 | 0.74 | 36.38 |
| local plaintext compaction | 250 | 105.46 | 2370.68 | 0.67 | 24.41 |

## Previous Baseline Comparison

The same-row previous runtime baseline is stored in
`docs/BENCHMARK_BASELINE.json`. Current comparison:

| Scenario | Previous writes/s | Current writes/s | Change | Write ms change | Query ms change |
| --- | ---: | ---: | ---: | ---: | ---: |
| local plaintext transaction batch | 173.14 | 173.77 | +0.36% | +0.36% | +83.37% |
| local encrypted transaction batch | 328.09 | 115.03 | -64.94% | -185.23% | +83.04% |
| table indexed equality lookup | 46.49 | 271.70 | +484.44% | +82.89% | +93.88% |

The headline improvement is the first-party indexed table API path: indexed lookup plus bulk
write setup now runs at 271.70 writes/s, a 5.84x speedup over the previous indexed table API
baseline. Local plaintext write throughput is roughly flat with the previous
raw baseline in this run, while query latency is still much lower. Local encrypted
write throughput is currently slower than the older baseline because encryption
still writes per-segment ciphertext; query and reopen latency improved, and
encrypted compaction remains future work.

## Bulk API Delta

The single-row APIs remain in the benchmark because they show the cost of
committing every row independently:

| Path | Writes/s | Compared with upsert() |
| --- | ---: | ---: |
| `upsert()` per row | 20.32 | 1.00x |
| `insert()` per row | 29.64 | 1.46x |
| `insertMany()` | 238.23 | 11.73x |
| `upsertMany()` | 103.77 | 5.11x |

For application code, prefer `insertMany()` and `upsertMany()` when a workflow can
commit a logical batch as one transaction.

## How To Read The Numbers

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

It also validates positive finite numeric fields, conservative latency
thresholds, and repeat metadata when a JSON evidence envelope is provided.
