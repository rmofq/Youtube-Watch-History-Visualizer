# Architecture

## Current implementation

Single-page Vue 3 + TypeScript (strict) + Vite app with a Pinia composition root. The same frontend `dist/` is served by GitHub Pages and wrapped by a Tauri 2 desktop shell for the Windows exe (pattern copied from the Lexinc reference project: minimal `src-tauri`, version-triple release check, NSIS/MSI + standalone assets). There is no backend: Takeout files are parsed entirely on-device.

### Layer map

| Layer                    | Files                                                                                                                      | Responsibility                                                                                                                                                                                                                                                                                                                                                               |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Composition root / state | `src/main.ts`, `src/App.vue`, `src/state/store.ts`                                                                         | App bootstrap, shell layout/view switching, and the Pinia store that wires ingestion results, preferences, length cache, and length-fetch progress into reactive state. Store logic stays wiring-only; statistics live in analysis.                                                                                                                                          |
| Ingestion                | `src/ingestion/model.ts`, `src/ingestion/takeout.ts`, `src/ingestion/videoLengths.ts`, `src/ingestion/demo.ts`             | Normalized `WatchEvent` model and Philippine-Time helpers; zip (entry-only extraction via `@zip.js/zip.js`), JSON, and HTML Takeout parsing; video-length providers (YouTube Data API batching in the web build, yt-dlp via Tauri commands in the exe); synthetic demo data.                                                                                                 |
| Analysis                 | `src/analysis/aggregates.ts`                                                                                               | Pure, framework-free statistics over normalized events: PH-time bucketing (day/month/year), distinct-vs-rewatch counts, length sums/coverage, streaks, channel/video rankings, hour/weekday distributions, filters. Consumes events plus a `videoId → seconds` length map; never imports UI or the store.                                                                    |
| Visualization            | `src/visualization/echarts.ts`, `src/visualization/chartOptions.ts`, `src/visualization/format.ts`, `src/components/*.vue` | On-demand ECharts registration and pure option builders; display formatting (lengths, dates, summary title); Vue components for import, length settings, the Summary (PNG-exportable) window, and the Detailed All/Year/Month/Day dashboard. Components call the store directly (composition-root pattern); presentation holds no business logic beyond display derivations. |
| Desktop shell            | `src-tauri/`                                                                                                               | Tauri 2 shell: native file-dialog read (`read_takeout_file`, remembers last directory), yt-dlp length command (`fetch_lengths_ytdlp` with batch timeouts/bisection/backoff/cancel/proxy passthrough, progress over an IPC channel), bundled yt-dlp sidecar fetched pinned + checksum-verified in CI (`scripts/fetch-yt-dlp.ps1` locally).                                    |

### Data flow

`File`/`Blob` → ingestion parse → `WatchEvent[]` (every record kept, rewatches included; malformed rows skipped and counted) → Pinia store (with on-device length cache merged by `videoId`) → analysis aggregates → chart options/components. Length enrichment runs after import and merges into the same length map, so every chart recomputes with coverage-aware totals; unknown lengths are excluded from sums and always reported as coverage, never estimated. “Video length” means the full length of each video started — playback speed is unknowable from Takeout and is not modeled.

### Dependency rules (enforced by review + generated import graph)

- No circular imports. Analysis imports only the ingestion model/types. Ingestion never imports analysis, components, or the store. Visualization components import the store; the store imports ingestion/analysis only.
- The composition root (`App.vue` + `store.ts`) stays thin wiring; new statistics belong in `aggregates.ts`, new parsing in `ingestion/`, new chart shapes in `chartOptions.ts`.
- Shared contracts: `WatchEvent` (ingestion→analysis), the length map (store→analysis), and ECharts option builders (visualization-internal, pure and unit-testable where practical).

### Decisions taken at scaffold

- Vue 3 (not React/Svelte/Vanilla): matches the adopted Lexinc patterns already referenced by `deploy.yml` and keeps one component model for the many dashboard views.
- Apache ECharts via `vue-echarts` (on-demand): calendar heatmap, treemap, dual-axis zoomable timelines, and canvas rendering fit this data better than hand-rolled charts.
- `@zip.js/zip.js` `BlobReader` over JSZip: lists entries and extracts only `watch-history.*` without loading a full multi-GB Takeout archive into memory (entry size is guard-checked before extraction).
- Tauri 2 over Electron for the exe: same frontend, native WebView2 shell, small installers; requires WebView2 on Windows and produces unsigned binaries (documented SmartScreen caveat in README).
- Lengths: BYO-key YouTube Data API v3 preferred whenever a key is set (web + exe — 50 IDs/call beats yt-dlp's page-per-video by orders of magnitude in practice), with the yt-dlp sidecar (exe, no setup, hidden console window) as the no-key fallback. Hand-rolled Innertube and oEmbed were rejected (fragile client versions, browser `User-Agent`/CORS-preflight blocks, oEmbed carries no duration); yt-dlp is exe-only, hence the provider split behind one `videoId → seconds` interface. See `docs/MODULE_OWNERSHIP.md` for the provider contract.
- Node pin moved from 20 (EOL 2026-04-30) to 24 LTS in CI workflows.
