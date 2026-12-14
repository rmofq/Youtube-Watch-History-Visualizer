# Youtube Watch History Visualizer - Changelog

## Unreleased

### Changed
- Markdown governance sync (`md-sync`): added the explicit sub-agent delegation gate to `AGENTS.md` (disjoint file ownership, contracts frozen before fan-out, self-contained delegation briefs, Agent Manager worktrees only on explicit request); previously only partially covered by the Agent Behavior section

## v1.7.0 — 2026-12-13

### Added

- Saved analyses dropdown: every analysis auto-saved on this device (up to 10, newest first) can be quickly restored from the import panel or the toolbar — pick by source file, watch count, and save date, with per-analysis delete. Existing single saved analyses migrate automatically, and known lengths now merge across all saved analyses
- Summary is now four pages — Overview (with favorite channel, peak hour, and busiest year highlights), Top channels, Most rewatched, and Longest videos, each with ranked thumbnails — downloadable individually or all at once as PNGs
- Channel names are clickable everywhere they are shown (Top channels, tables, day list, summary) when Takeout provided a channel URL; hovering a channel bar, donut slice, or treemap block shows the channel's representative video thumbnail and stats, and clicking it opens the channel (Takeout exports carry no channel-logo/avatar data, so channels are represented by a video thumbnail, with monogram initials as fallback)
- Detailed view can separate YouTube from YouTube Music (source filter chips with counts; Music watches are badged in lists/tables). Categorization uses the Takeout `product` field, so it applies to JSON/CSV imports; HTML imports carry no product info and count as YouTube
- Clicking the Detailed tab now scrolls straight to the dashboard below the Video lengths section
- Summary pages 3 (Most rewatched) and 4 (Longest videos) always include video titles and thumbnails

### Fixed

- Summary PNG exports no longer crop: capture now uses the card's explicit scroll dimensions with fonts/images awaited
- Videos longer than 100 hours (e.g. multi-thousand-hour livestreams) are excluded from all length totals, coverage, averages, channel-by-length rankings, and longest lists; affected views show how many watches this excluded

## v1.6.0 — 2026-12-13

### Added

- Import progress bar: determinate reading/extraction progress plus a parsing stage across all dropped files (shown on the import screen and during re-imports)
- YouTube Data API is now the default length source whenever a key is set — in the web version and the desktop exe alike (50 videos per request, thousands in seconds, versus yt-dlp's one page load per video). yt-dlp remains the exe's no-key fallback

### Fixed

- Desktop yt-dlp length fetches no longer pop up a blank console window (`CREATE_NO_WINDOW`), stream output unbuffered, and update the in-app progress bar as each length arrives instead of only after each 50-video batch

### Changed

- Shorter, plainer copy across the import panel, video-length settings, and footer

## v1.5.0 — 2026-12-12

Feature-complete milestone release (version jumped from v1.1.0 by choice; no breaking changes or data-format changes — saved analyses, length/unknown caches, and backup CSVs carry over untouched).

### Added

- YouTube Data API quota hardening: `videos.list` now also requests `fields=items(id,contentDetails/duration)` (still `part=contentDetails`, 1 unit per 50-ID batch); video IDs omitted from API responses (deleted/private/live) are negative-cached on-device as “unknown” and skipped on future fetches/imports, with a **Retry unknown lengths** button to re-check them; on quota/`dailyLimitExceeded` (or any 403) the remaining batch queue halts immediately and all lengths fetched up to that point are saved instead of discarded

## v1.1.0 — 2026-12-12

### Added

- Richer video/channel visuals: synthetic demo videos now get locally generated placeholder thumbnails (their fake `demo-…` IDs have no real YouTube thumbnails — the reason demo data previously showed none), channels get deterministic monogram icons everywhere a video/channel is listed, the Detailed view gains a Top channels list (monogram + representative video thumbnail per channel), and the Summary card gains Most-rewatched/Longest-video thumbnail highlight cards plus top-channel representative thumbnails when “Include video titles and thumbnails” is on (channel names now always shown, including for the most-rewatched video)
- README step-by-step guides: full Google Takeout export walkthrough (which file to drop, privacy) and creating a free YouTube Data API v3 key in Google Cloud Console for web-version video lengths, including key-safety notes

## v1.0.0 — 2026-12-12

### Added

- Initial application scaffold and full feature implementation: Vue 3 + TypeScript + Vite + Pinia frontend with Apache ECharts visualizations
- Google Takeout ingestion for `watch-history.json` and `watch-history.html`, raw-file and multi-zip/split-archive drops, with rewatches preserved as separate watch events and search history ignored
- All-time / by-year / by-month / by-day detailed dashboard (Philippine Time bucketing): dual-axis watch + video-length timelines, calendar heatmap, weekday × hour heatmap, channel rankings/treemap/donut, duration histogram, most-rewatched and longest-video tables, filters, and CSV export
- Shareable Summary window with a manually entered name/email heading (“{name}’s Watch History”) and one-click PNG download (titles opt-in only)
- Video-length enrichment: bundled yt-dlp sidecar in the Tauri desktop exe (batched, timeouts, bisection retries, rate-limit backoff, optional user proxy, cancellation) and optional BYO-key YouTube Data API v3 fetching in the web build, with on-device length caching and coverage reporting
- Tauri 2 Windows shell adapted from the Lexinc reference implementation (minimal Rust commands for native file picking and yt-dlp lengths), checksum-pinned yt-dlp sidecar fetching for local dev and CI, and a `release-tauri.yml` workflow that attaches NSIS/MSI/standalone assets to GitHub Releases with version-triple verification
- GitHub repository initiated at `rmofq/Youtube-Watch-History-Visualizer`; Pages deploy workflow updated to the Node 24 LTS pin and activated via the `build:pages` script with the confirmed exact-case `VITE_BASE` subpath
- Vitest suite covering ingestion (JSON/HTML, rewatches, malformed rows), Philippine-Time bucketing, aggregates/streaks/coverage, Data API batching/quota handling, and formatting; codebase docs (`ARCHITECTURE.md`, `MODULE_OWNERSHIP.md`, `AI_CONTEXT.md`, `CODEBASE_MAP.md`, handoffs) updated to the real implementation and generated indexes regenerated
- Video-length provider choice in **Video lengths** settings: Automatic (desktop exe defaults to bundled yt-dlp, web uses your key), explicit built-in yt-dlp (exe only), or explicit YouTube Data API with your own key (web and exe) — persisted on-device
- Re-importable backup CSV: “Export backup CSV” now writes every watch in the current scope/filters plus known video lengths (UTC + Philippine-Time timestamps, title, video ID, URL, channel), and the importer accepts the exported `.csv` (raw or inside a zip) exactly like a Takeout file, restoring lengths from the file with no API quota spent
- On-device saved analysis: after import/fetch, the analyzed watches + lengths are saved only on your device (fingerprint-matched); re-importing the same data reuses known lengths and notes the match, and the import screen offers “Restore saved visualization” / “Delete saved analysis”
- Video thumbnails (from each video ID) and explicit channel labels in the Detailed day list and most-rewatched/longest tables; Summary card unchanged (no titles/thumbnails by default)
- Timeline drill-down zoom in the All-time Detailed view: click a month to zoom into its weeks, a week into its days, and a day into its hours (Philippine Time), with hover/chart tooltips, breadcrumb buttons, and Zoom out / Reset controls; underlying axis pan/zoom for many buckets is retained, and week/hour bucketing is covered by analysis tests

### Changed

- CSV export redesigned from per-scope aggregate buckets to a full backup file (every watch in scope plus known lengths) that the app can import back as a data source; aggregates are recomputed from the imported events
- Post-merge handoff/state docs (`docs/NEXT_AGENT_HANDOFF.md`, `docs/AI_CONTEXT.md`, `AI_WORKFLOW_HANDOFF.md`) updated to the merged `main` state (scaffold PR #1, live Pages site), and the Pages workflow hardened with `actions/configure-pages` `enablement: true` after the first deploy failed because Pages was not yet enabled on the new repository
- Renamed the project and folder from "Youtube History Visualizer" to "Youtube Watch History Visualizer"; updated all internal references including the provisional Pages `VITE_BASE` in `.github/workflows/deploy.yml` (subsequently confirmed against the created remote)
- CI Node pin updated from 20 (end-of-life 2026-04-30) to 24 LTS in the Pages deploy workflow and the new desktop release workflow
