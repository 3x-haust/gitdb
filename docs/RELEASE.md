# Release Handoff

This project separates local release validation from credential-gated live
operations. Local dry-runs are safe to run on any contributor machine. Live
GitHub benchmarks, npm publishing, GitHub releases, and Pages deployment require
explicit credentials and a human-owned release decision.

## Local Dry-Run

Run these commands before asking for a live release:

```bash
corepack pnpm check
corepack pnpm test
corepack pnpm build
corepack pnpm example
GITDB_BENCH_ROWS=250 corepack pnpm benchmark:gate
GITDB_BENCH_ROWS=1000 corepack pnpm benchmark:gate
GITDB_BENCH_ROWS=250 corepack pnpm benchmark:compare
corepack pnpm pack:dry-run
corepack pnpm publish:dry-run
```

`pack:dry-run` builds the package and prints the npm tarball payload without
uploading it. `publish:dry-run` uses `npm publish --dry-run --access public`, so
it validates metadata without publishing to the registry.

## Credential-Gated Live Steps

These steps are intentionally not part of default CI and must not run from a
developer shell without a release owner:

1. Live GitHub storage benchmark with `corepack pnpm benchmark:github`.
2. GitHub branch push and pull request creation.
3. npm publish through trusted publishing.
4. GitHub release creation and GitHub Pages deployment.
5. Post-release smoke checks against npm and the public website.

Each live step should write evidence under `evidence/rebuild/` or a release
artifact before the release owner proceeds to the next step.

## Release Workflow

`.github/workflows/release.yml` is the package release entry point. It supports
two paths:

- Manual `workflow_dispatch`, which always runs package dry-run validation.
- Tag pushes matching `v*`, which run the same validation before any publish
  job can start.

The `dry-run` job runs `corepack pnpm check`, `corepack pnpm test`, `corepack
pnpm build`, a 25-row benchmark gate, `pack:dry-run`, and `publish:dry-run`.
It has no npm token dependency.

The `publish` job runs only after `dry-run` succeeds on a `v*` tag and either:

- the workflow was started from a `v*` tag, or
- a release owner manually started `workflow_dispatch` on a `v*` tag with
  `publish=true`.

The publish job is bound to the GitHub environment `npm-publish`; configure that
environment with required reviewers before using it for a live release. The job
uses GitHub Actions OIDC (`id-token: write`) and does not read `NPM_TOKEN`.

## Live GitHub Benchmark

`benchmark:github` writes real Git tree commits. It is opt-in and fails before a
remote write when required credentials are missing.

Required environment:

```env
GITDB_GITHUB_TOKEN=github_token_with_contents_write_access
GITDB_GITHUB_OWNER=3x-haust
GITDB_GITHUB_REPO=gitdb-benchmark-sandbox
GITDB_GITHUB_BRANCH=gitdb-bench
GITDB_BENCH_GITHUB_PREFIX=gitdb/bench-YYYYMMDD
GITDB_BENCH_GITHUB_ROWS=8
```

Use an isolated repository or an isolated branch/prefix pair. The token should
be a fine-grained GitHub token or GitHub App token with repository Contents read
and write permission only for the benchmark repository. Do not run live
benchmarks against the product source branch.

Cleanup policy:

- Keep benchmark commits only when they are release evidence.
- Delete temporary prefixes after the release handoff is complete.
- Prefer a short-lived branch such as `gitdb-bench`.
- Rotate or revoke temporary tokens after use.

## npm Trusted Publishing

The package metadata is configured for public npm publishing with provenance:

```json
{
  "publishConfig": {
    "access": "public",
    "provenance": true
  }
}
```

The preferred live path is npm trusted publishing from GitHub Actions, using
OpenID Connect rather than a long-lived `NPM_TOKEN`. Configure the npm package
trusted publisher to point at this repository and the release workflow:

```text
Organization or user: 3x-haust
Repository: gitdb
Workflow filename: release.yml
Environment name: npm-publish
Allowed actions: npm publish
```

npm trusted publishing currently requires npm CLI 11.5.1 or later and Node
22.14.0 or later on a GitHub-hosted runner. The release workflow uses Node 24
and disables package-manager caching in the release build. The workflow must
include:

```yaml
permissions:
  contents: read
  id-token: write
```

The release job should run `corepack pnpm check`, `corepack pnpm test`,
`corepack pnpm build`, `corepack pnpm pack:dry-run`, and then `npm publish
--access public` only from a `v*` tag-gated release path.
Trusted publishing automatically uses OIDC for authentication and provenance.
Official reference: https://docs.npmjs.com/trusted-publishers/

## GitHub Release

Create a GitHub release only after local verification, benchmark comparison,
package dry-run, and trusted publisher configuration are complete. Release
notes should start from `docs/RELEASE_NOTES.md` and include:

- Architecture changes in the runtime/storage engine.
- Performance deltas from `docs/BENCHMARKS.md` and `site/benchmark.json`.
- Migration notes from `docs/MIGRATION.md`.
- Known limits and credential-gated follow-up work.

Use the Pull Request Draft and Live Handoff Checklist in
`docs/RELEASE_NOTES.md` for PR creation, npm publish, Pages deployment, and
post-release smoke validation.

## Post-Release Validation

After publish, validate:

```bash
npm view @3xhaust/gitdb version
npm view @3xhaust/gitdb dist.tarball
npm pack @3xhaust/gitdb --dry-run
```

Then open the public site and verify the benchmark table, guarantee matrix,
documentation links, and npm install command render correctly.
