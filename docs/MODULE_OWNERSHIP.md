# Module Ownership

Real files as scaffolded. See `docs/ARCHITECTURE.md` for the layer rationale and `docs/generated/IMPORT_GRAPH.md` for actual import edges/cycles.

## Domain modules

### Ingestion — `src/ingestion/`

- `model.ts` — normalized `WatchEvent` contract, `videoId` extraction, Philippine-Time (`Asia/Manila`) part/range helpers. Shared contract; changes here ripple to analysis and store — single-owner, coordinate before editing.
- `takeout.ts` — Takeout parsing: zip entry location by basename (`watch-history.json` preferred, `.html` fallback, localized folders tolerated), JSON parsing, best-effort HTML parsing (PH-local timestamps, skipped-row reporting), raw-file and multi-file merging. Search history is deliberately ignored. Rewatches are never deduplicated.
- `videoLengths.ts` — length-provider boundary: `fetchLengthsViaDataApi` (50 IDs/call, concurrency, timeout/retry, quota surfacing, injectable fetch for tests), `fetchLengthsViaYtDlp` (Tauri IPC channel), `cancelYtDlpLengths`, native dialog picking, ISO-8601 duration parsing. Providers return `videoId → seconds` plus unknown IDs; analysis never knows which provider ran.
- `demo.ts` — deterministic synthetic demo events/lengths for preview without a real export.

### Analysis — `src/analysis/`

- `aggregates.ts` — pure statistics: `bucketize`, `computeOverview`, streaks, channel/video rankings, duration histogram, hour/weekday matrices, filters, day lookup. Owns the distinct-vs-rewatch and known-length-coverage semantics. No Vue, DOM, Tauri, or store imports.

### Visualization — `src/visualization/` + `src/components/`

- `echarts.ts` — on-demand ECharts component registration (single place; add charts/components here).
- `chartOptions.ts` — pure ECharts option builders (dual-series timelines, calendar/hour-weekday heatmaps, bars, treemap, donut, histogram).
- `format.ts` — display formatting: durations, counts, PH dates, `summaryTitle` (`"{name}'s Watch History"` with fallback).
- `ImportPanel.vue` — dropzone/file-picker import surface (+ native dialog button in the exe, demo-data button).
- `LengthSettings.vue` — length-fetch controls, API-key/proxy preferences, progress/coverage display.
- `SummaryView.vue` — four-page shareable summary (Overview highlights, Top channels, Most rewatched, Longest videos) + per-page/all PNG export (`html-to-image`, explicit scroll dimensions); titles opt-in only.
- `DetailedView.vue` — All/Year/Month/Day scopes, filters, KPI strip, charts, tables, day list, backup CSV export.
- `SavedAnalysesPicker.vue` — saved-analyses dropdown (restore any on-device analysis by fingerprint; optional delete selected/all), used by ImportPanel and the App toolbar.
- `savedAnalysis.ts` (in `src/state/`) — multi-snapshot on-device store (`ywhv.savedAnalyses`, ≤10, fingerprint-deduped, legacy single-key migration, quota trimming).

### State / composition root — `src/state/store.ts`, `src/App.vue`, `src/main.ts`

- `store.ts` — Pinia composition root: holds events, length map + on-device cache, parse status/warnings, display-name/API-key/proxy/last-directory preferences (localStorage only when the user opts in, except last-directory/proxy which are device prefs), import actions, and length-fetch orchestration (provider selection: BYO-key Data API whenever a key is set, else yt-dlp fallback in Tauri). Wiring only — statistics stay in analysis.
- `App.vue` — thin shell: header (brand, display-name field), import-vs-data layout, Summary/Detailed view switch, global drag-and-drop import, footer privacy note.
- `main.ts` — bootstrap (Pinia + root component + global styles).

### Desktop shell — `src-tauri/`

- `src/lib.rs` — Tauri commands: `read_takeout_file` (returns base64 + directory/file name for last-directory memory), `fetch_lengths_ytdlp` (fallback only: `CREATE_NO_WINDOW` + `PYTHONUNBUFFERED` so no blank console window and lines stream live, sequential 50-URL batches, per-batch timeouts with kill, recursive bisection on timeout/empty results, rate-limit backoff with cancellable sleeps, optional `--proxy` passthrough, per-video progress via IPC channel), `cancel_ytdlp_lengths`.
- `tauri.conf.json`, `Cargo.toml`, `capabilities/default.json`, `icons/` — shell config copied/adapted from Lexinc; version must stay in sync with `package.json`.
- `binaries/` — yt-dlp sidecar placeholder only; the binary itself is git-ignored and fetched pinned + checksum-verified (`scripts/fetch-yt-dlp.ps1` locally, release workflow in CI).

## Shared / high-traffic files (single-owner, coordinate first)

- `package.json` + lockfile, `vite.config.ts`, `tsconfig.json`, `eslint.config.js` — tooling; changes affect every command.
- `src/state/store.ts` — composition root; every component consumes it.
- `src/App.vue` — root shell/view switching.
- `src/ingestion/model.ts` — cross-domain contract (`WatchEvent`, PH-time helpers).
- `src-tauri/tauri.conf.json` + `src-tauri/Cargo.toml` + `package.json` version triple — release workflow enforces equality with the tag.
- `.github/workflows/deploy.yml` (Pages, Node 24, `VITE_BASE` exact-case `/Youtube-Watch-History-Visualizer/` confirmed against the remote) and `.github/workflows/release-tauri.yml` (desktop releases).

## Non-owners / out of scope

- No backend, accounts, or sync: watch-history records live in memory only; only opt-in preferences and the length cache persist on-device.
- No public/shared API key is ever shipped or committed; the web length provider requires the user's own key.
- No proxy provision/rotation by the app: yt-dlp accepts a user-supplied proxy only.
