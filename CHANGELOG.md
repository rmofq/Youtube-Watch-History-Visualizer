# Youtube Watch History Visualizer - Changelog

## Unreleased

### Added

- Initial application scaffold and full feature implementation (v0.1.0): Vue 3 + TypeScript + Vite + Pinia frontend with Apache ECharts visualizations
- Google Takeout ingestion for `watch-history.json` and `watch-history.html`, raw-file and multi-zip/split-archive drops, with rewatches preserved as separate watch events and search history ignored
- All-time / by-year / by-month / by-day detailed dashboard (Philippine Time bucketing): dual-axis watch + video-length timelines, calendar heatmap, weekday × hour heatmap, channel rankings/treemap/donut, duration histogram, most-rewatched and longest-video tables, filters, and CSV export
- Shareable Summary window with a manually entered name/email heading (“{name}’s Watch History”) and one-click PNG download (titles opt-in only)
- Video-length enrichment: bundled yt-dlp sidecar in the Tauri desktop exe (batched, timeouts, bisection retries, rate-limit backoff, optional user proxy, cancellation) and optional BYO-key YouTube Data API v3 fetching in the web build, with on-device length caching and coverage reporting
- Tauri 2 Windows shell adapted from the Lexinc reference implementation (minimal Rust commands for native file picking and yt-dlp lengths), checksum-pinned yt-dlp sidecar fetching for local dev and CI, and a `release-tauri.yml` workflow that attaches NSIS/MSI/standalone assets to GitHub Releases with version-triple verification
- GitHub repository initiated at `rmofq/Youtube-Watch-History-Visualizer`; Pages deploy workflow updated to the Node 24 LTS pin and activated via the `build:pages` script with the confirmed exact-case `VITE_BASE` subpath
- Vitest suite covering ingestion (JSON/HTML, rewatches, malformed rows), Philippine-Time bucketing, aggregates/streaks/coverage, Data API batching/quota handling, and formatting; codebase docs (`ARCHITECTURE.md`, `MODULE_OWNERSHIP.md`, `AI_CONTEXT.md`, `CODEBASE_MAP.md`, handoffs) updated to the real implementation and generated indexes regenerated

### Changed

- Post-merge handoff/state docs (`docs/NEXT_AGENT_HANDOFF.md`, `docs/AI_CONTEXT.md`, `AI_WORKFLOW_HANDOFF.md`) updated to the merged `main` state (scaffold PR #1, live Pages site), and the Pages workflow hardened with `actions/configure-pages` `enablement: true` after the first deploy failed because Pages was not yet enabled on the new repository
- Renamed the project and folder from "Youtube History Visualizer" to "Youtube Watch History Visualizer"; updated all internal references including the provisional Pages `VITE_BASE` in `.github/workflows/deploy.yml` (subsequently confirmed against the created remote)
- CI Node pin updated from 20 (end-of-life 2026-04-30) to 24 LTS in the Pages deploy workflow and the new desktop release workflow
