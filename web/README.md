# GitDB web

The GitDB page at https://axolotl.zip/gitdb. It is not a site of its own: the [axolotl](https://github.com/3x-haust/axolotl) site pulls this folder at build time and mounts it at `mount`. The older static page in `site/` (GitHub Pages) is separate and unchanged.

## Contract

- `project.json`: name, mount path, colours, icons, the card on the company page, and the page's title, description and share image (ko, en).
- `src/index.tsx`: exports `routes`, a map from the path under the mount (`""` for the first page) to a React component.
- `public/`: files served at `/projects/gitdb/` (icons, share image, card shots).
- Code imports shared pieces only from `@axolotl/kit`. React, styled-components and motion come from the axolotl site.
- GitDB's own design tokens are in `src/design.ts`. Page facts are in `src/data.ts` (code sample, benchmark numbers from `docs/BENCHMARKS.md`) and `src/proof.ts` (the commits shown in the hero, captured from the built library with the GitHub API answered in memory).

## Working on it

Keep `gitdb` and `axolotl` side by side (`~/Personal/gitdb`, `~/Personal/axolotl`). `npm run dev` in axolotl links this folder, so edits here show up live at http://localhost:4190/gitdb.

- `node web/scripts/share-images.mjs`: redraws `public/og/home.png`, the PNG icons and the card shots from the running dev server (`GITDB_WEB_URL` to point elsewhere).

A push to `main` that touches `web/` runs `.github/workflows/axolotl-site.yml`. It writes this commit into axolotl's `projects.json`, and that commit deploys axolotl.zip.
- Headline face is self-hosted (OFL, `public/fonts/OFL.txt`). `bash web/scripts/font.sh` (settings in `scripts/font.env`) rebuilds it with every character used in `src/` and `project.json`. Rerun it after changing copy.
