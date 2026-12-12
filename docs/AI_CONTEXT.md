# AI Context

How this workspace fits together. Read this after `AGENTS.md` / `CONTRIBUTING.md` and before the handoff docs.

## What this project is

**Youtube Watch History Visualizer** — a local-first tool that visualizes a user's own YouTube watch history from a Google Takeout export: watches and total video length by day, month, and year (Philippine Time), plus a shareable PNG summary. Ships as a GitHub Pages web app and a Tauri Windows exe from one Vue/TypeScript codebase. No backend and nothing is uploaded; after import, the analyzed watches + fetched lengths are saved only on-device (`src/state/savedAnalysis.ts`, fingerprint-matched, deletable) so the same visualization can be restored and known lengths reused without spending API quota again. The app's own backup CSV export (Detailed view) is re-importable like a Takeout file and carries known lengths with it.

GitHub remote: `rmofq/Youtube-Watch-History-Visualizer` (public, for Pages). Pages URL: `https://rmofq.github.io/Youtube-Watch-History-Visualizer/` (`VITE_BASE=/Youtube-Watch-History-Visualizer/`, exact case confirmed).

## Current state

Application implemented at v1.5.0 (latest GitHub Release, feature-complete milestone; first release was v1.0.0; merged to `main` via PR #1 `6ea1e6e` plus follow-ups); GitHub Pages deploy verified green and the site/assets return HTTP 200. Desktop release assets are built by `release-tauri.yml` when a `vX.Y.Z` Release is published. On-device storage keys (`ywhv.*`) and the Tauri identifier (`com.ywhv.desktop`) are stable across deployments/releases, so saved analysis + length cache survive updates; only explicit user deletion/browser-or-app-data clearing removes them. See `docs/NEXT_AGENT_HANDOFF.md` for the live state. Stack decisions, layer map, and dependency rules: `docs/ARCHITECTURE.md`. Real file ownership: `docs/MODULE_OWNERSHIP.md`.

## Runtime / commands

Node **24 LTS** is the pinned CI runtime (`engines >=22` locally; Node 20 is EOL since 2026-04-30 — do not downgrade the pins). Local machine: Node v24.5.0 / npm 11.5.1.

- `npm run dev` — Vite dev server (also Tauri `devUrl`)
- `npm run build` — `vue-tsc` + production build
- `npm run build:pages` — typecheck + build honoring `VITE_BASE` (Pages)
- `npm run typecheck` — `vue-tsc --noEmit`, must pass clean
- `npm run lint` — ESLint flat config, **0 errors** required (stylistic warnings tolerated)
- `npm test` — Vitest unit tests (synthetic fixtures only)
- `npm run format` — Prettier
- `npm run generate:index` — regenerate `docs/generated/` indexes
- `npm run fetch:yt-dlp` — download pinned yt-dlp sidecar into `src-tauri/binaries/` (desktop dev only)
- `npx tauri dev|build` — desktop shell (needs Rust MSVC toolchain; use the VS2022 BuildTools environment)

## Where things live (one line each)

- Entry/composition root: `src/main.ts`, `src/App.vue`, `src/state/store.ts` (Pinia; saved-analysis snapshot in `src/state/savedAnalysis.ts`)
- Ingestion: `src/ingestion/model.ts` (contract + PH-time helpers), `takeout.ts` (zip/JSON/HTML), `csv.ts` (re-importable backup CSV build/parse), `videoLengths.ts` (provider choice resolver + Data API + yt-dlp providers), `demo.ts`
- Analysis: `src/analysis/aggregates.ts` (pure statistics; rewatches preserved, coverage-aware lengths)
- Visualization: `src/visualization/*` (ECharts registration, option builders incl. dual-series tooltips, formatting) + `src/components/*` (ImportPanel, LengthSettings, SummaryView, DetailedView — All-time timeline clicks drill month → week → day → hour)
- Desktop: `src-tauri/src/lib.rs` (dialog read + yt-dlp length command), `src-tauri/tauri.conf.json`
- CI: `.github/workflows/deploy.yml` (Pages on push to main), `.github/workflows/release-tauri.yml` (on published GitHub Release; downloads pinned yt-dlp, verifies versions, attaches NSIS/MSI/standalone)

## Hard rules recap

Never commit directly to `main` (branch → PR → checks → squash-merge; the initial governance commit is the sole bootstrap exception). Assess `README.md` + `CHANGELOG.md` on every PR. TypeScript strict, no `any`, no comments unless requested. Thin composition root, no circular imports, domain modules never import the root/store. Privacy: never commit real Takeout files (git-ignored: `takeout-*.zip`, `imports/`, `*.local.*`), real names/keys, or screenshots with real titles; tests use synthetic fixtures only. A user's own API key is never committed or embedded in the Pages build.
