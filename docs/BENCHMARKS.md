# GitDB Benchmarks

Benchmarks separate local execution from remote durability. GitDB should feel
fast because reads and query planning run in the local runtime; GitHub is a
durable sync and audit layer, not the per-query hot path.

## Commands

Run the current local benchmark:

```bash
GITDB_BENCH_ROWS=250 corepack pnpm benchmark:evaluate
```

Refresh the website comparison evidence:

```bash
GITDB_BENCH_ROWS=250 corepack pnpm benchmark:compare
```

Run the CI smoke gate:

```bash
GITDB_BENCH_ROWS=25 corepack pnpm benchmark:gate
```

## Current Smoke Evidence

Captured on 2026-06-14 KST with `GITDB_BENCH_ROWS=25 corepack pnpm
benchmark:evaluate`:

| Scenario | Rows | Write ms | Writes/s | Query ms | Reopen ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| local plaintext throttled visible snapshots | 25 | 646.19 | 38.69 | 10.26 | 20.38 |
| local encrypted mutation log | 25 | 650.07 | 38.46 | 2.06 | 24.26 |
| orm local plaintext indexed lookup | 25 | 1012.42 | 24.69 | 1.47 | 32.68 |
| local plaintext compaction | 25 | 96.23 | 259.80 | 2.58 | 11.56 |

The smoke run is intentionally small so CI can catch regressions without making
wall-clock speed the product contract.

## Previous Local Run

The previous documented local engine comparison is retained as historical
context:

| Scenario | Previous writes/s | Current writes/s | Change |
| --- | ---: | ---: | ---: |
| local plaintext visible snapshots | 173.14 | 1703.61 | +883.95% |
| local encrypted mutation log | 328.09 | 1066.70 | +225.12% |

Retired server-adapter numbers are no longer part of the public benchmark
surface. The benchmark now measures the first-party runtime, repository API,
indexed lookup, reopen latency, compaction, and optional GitHub tree-commit sync.

## How To Read The Numbers

- `writeMs` is the time spent on the scenario's write or maintenance operation.
- `writesPerSecond` normalizes `rows / writeMs`.
- `Query ms` is a join for engine scenarios and an indexed equality lookup for
  the ORM scenario.
- `reopenMs` measures a fresh runtime opening the committed store and running the
  validation query.

For bulk writes, prefer `insertMany()` and `saveMany()` over repeated single-row
`save()` calls. For remote durability, GitHub tree commits batch files into one
commit; GitHub is still not used for SELECT execution.

## Benchmark Gate

`benchmark:gate` validates:

- required scenario keys
- positive finite numeric fields
- conservative latency thresholds
- repeat metadata when a JSON evidence envelope is provided

The default current profile checks local plaintext, local encrypted, and ORM
local plaintext scenarios. The complete profile also reserves keys for
`insertMany`, `saveMany`, reopen, and compaction evidence as the benchmark suite
expands.
