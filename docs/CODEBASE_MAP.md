# Codebase Map

Navigation aid — `docs/generated/` indexes are regenerated from the actual tree (`npm run generate:index`); verify against source before behavioral changes.

## Application

| Path                                | Role                                                                                               |
| ----------------------------------- | -------------------------------------------------------------------------------------------------- |
| `src/main.ts`                       | Bootstrap: Vue + Pinia + global styles                                                             |
| `src/App.vue`                       | Shell: header/display-name field, import surface, Summary/Detailed switch, global drop import      |
| `src/style.css`                     | Global dark theme tokens and shared component classes (cards, KPIs, tables, chips, badges)         |
| `src/state/store.ts`                | Pinia composition root: events, lengths + cache, preferences, import/length-fetch orchestration    |
| `src/ingestion/model.ts`            | `WatchEvent` contract, video-id extraction, Philippine-Time helpers                                |
| `src/ingestion/takeout.ts`          | Zip/JSON/HTML Takeout parsing into normalized events (rewatches kept, search ignored)              |
| `src/ingestion/videoLengths.ts`     | Length providers: YouTube Data API (web) and yt-dlp via Tauri IPC (exe); ISO-8601 duration parsing |
| `src/ingestion/demo.ts`             | Deterministic synthetic demo data                                                                  |
| `src/analysis/aggregates.ts`        | Pure statistics: PH bucketing, overview, streaks, rankings, distributions, filters                 |
| `src/visualization/echarts.ts`      | On-demand ECharts registration + `VChart` export                                                   |
| `src/visualization/chartOptions.ts` | Pure ECharts option builders                                                                       |
| `src/visualization/format.ts`       | Display formatting (durations, dates, summary title)                                               |
| `src/components/ImportPanel.vue`    | Dropzone + file pickers + demo button                                                              |
| `src/components/LengthSettings.vue` | Length-fetch controls, key/proxy preferences, progress/coverage                                    |
| `src/components/SummaryView.vue`    | Shareable summary card, PNG export                                                                 |
| `src/components/DetailedView.vue`   | All/Year/Month/Day scopes, charts, tables, day list, CSV export                                    |

## Desktop shell

| Path                                  | Role                                                                                           |
| ------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `src-tauri/src/lib.rs`                | Commands: `read_takeout_file`, `fetch_lengths_ytdlp`, `cancel_ytdlp_lengths`                   |
| `src-tauri/src/main.rs` / `build.rs`  | Binary entry / Tauri build hook (Lexinc pattern)                                               |
| `src-tauri/tauri.conf.json`           | Window, bundle (NSIS/MSI), yt-dlp `externalBin`, identifier `com.ywhv.desktop`                 |
| `src-tauri/Cargo.toml`                | Rust deps (Tauri 2, dialog plugin, serde) + release profile                                    |
| `src-tauri/capabilities/default.json` | Window permissions: core + dialog open                                                         |
| `src-tauri/icons/`                    | Generated icon set (`npx tauri icon public/icon.png`)                                          |
| `scripts/fetch-yt-dlp.ps1`            | Downloads pinned yt-dlp 2026.07.04 + verifies SHA-256 into `src-tauri/binaries/` (git-ignored) |

## Tooling / CI / docs

| Path                                               | Role                                                                                     |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `package.json`, lockfile                           | Scripts/deps; version triple master (keep in sync with Tauri/Cargo for releases)         |
| `vite.config.ts`                                   | Vue plugin, `VITE_BASE                                                                   |     | "./"` base, Vitest config, Tauri dev server port |
| `tsconfig.json`, `eslint.config.js`, `.prettierrc` | Strict TS, ESLint flat (0 errors), Prettier                                              |
| `.github/workflows/deploy.yml`                     | GitHub Pages on push to `main` (Node 24, `build:pages`)                                  |
| `.github/workflows/release-tauri.yml`              | Windows exe release assets on published GitHub Release                                   |
| `scripts/generate-agent-context.ts`                | Regenerates `docs/generated/*` indexes                                                   |
| `docs/generated/`                                  | FILE_INDEX / IMPORT_GRAPH / MODULE_SUMMARY / ENTRY_POINTS (generated — do not hand-edit) |
| `docs/ARCHITECTURE.md`, `docs/MODULE_OWNERSHIP.md` | Layer map and file ownership                                                             |
| `docs/agent-context/*.md`                          | Per-domain agent briefs (ingestion/analysis/visualization/state)                         |
