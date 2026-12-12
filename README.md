# Youtube Watch History Visualizer

Visualize your own YouTube watch history from a Google Takeout export — watches and total **video length** by day, month, and year, with a shareable summary card. Everything is parsed locally in your browser or in the desktop exe; nothing is uploaded.

## Features

- **Import**: drop a Google Takeout `.zip` containing `watch-history.json` (or `watch-history.html`), a raw JSON/HTML history file, a backup `.csv` exported from this app (see below), or several split Takeout zips at once. Search history is ignored. Rewatches are kept and counted as separate watches.
- **Detailed view**: All-time / by-year / by-month / by-day dashboard with dual-axis timelines (watches + total video length) — in All time, clicking the timeline drills month → week → day → hours (tooltips and breadcrumb/Zoom out controls explain and reverse it; drag/scroll still pans/zooms the axis when there are many buckets) — a GitHub-style calendar heatmap, weekday × hour heatmap, top channels (by watches and by length) with a Top channels list (channel monogram icons + a representative video thumbnail per channel), treemap + donut share, duration histogram, most-rewatched and longest-video tables with video thumbnails and channel icons/names, a day list with thumbnails and channel labels, date/channel filters, and a re-importable backup CSV export of the current scope. Synthetic demo data uses locally generated placeholder thumbnails (demo IDs are not real YouTube videos).
- **Summary view**: a screenshot-ready card headed “{your name}’s Watch History” (the name/email label is yours to type — the Takeout file contains no account name), with headline totals and yearly bars. Download it as a PNG to share. Video titles/thumbnails are excluded from the image unless you opt in via “Include video titles and thumbnails”, which adds Most-rewatched and Longest-video highlight cards with thumbnails and representative thumbnails for the top channels; channel names are always shown.
- **Video lengths**: lengths are the full length of each video started (playback speed is not accounted for, and the UI labels them “video length”, never watch time).
  - **Desktop exe**: fetched automatically with the bundled yt-dlp sidecar by default — no setup, API key, or Python required. Handles timeouts, batch retries/bisection, backoff on rate limiting, cancellation, and an optional user-supplied proxy. You can instead choose your own YouTube Data API key in **Video lengths** settings — the exe offers both choices.
  - **Web (GitHub Pages)**: optional, using your own YouTube Data API v3 key (batched 50 IDs per request). Lengths are cached on-device by video ID (in both the web version's browser storage and the exe's app storage, kept separately), so importing a different file that contains an already-known video reuses the local copy and only new videos are fetched; a backup CSV export carries known lengths between the web version and the exe.
  - Videos whose length is unavailable (deleted, private, live) are reported as unknown with a coverage percentage — never estimated.
- **Timezone**: all day/month/year bucketing uses Philippine Time (Asia/Manila).
- **Privacy**: nothing is uploaded. After import, the analyzed data (watches + fetched lengths) is saved only on your device so the same visualization can be restored instantly — without re-importing or spending API quota again when the same file/data is imported (matched by a data fingerprint). Delete it anytime via “Delete saved analysis” or “Clear data”. Only preferences (display name, last folder, optional API key/proxy/provider choice) are stored otherwise, and only if you choose to remember them. Web deployments and exe updates do not clear this on-device data (storage keys and the exe app ID are stable across releases); the saved analysis is removed only by “Delete saved analysis” / “Clear data”, and the length cache only by explicitly clearing browser site data or deleting the exe's app data. A backup CSV export contains your full watch history plus lengths — treat it like the Takeout file itself and never commit or share it. Real-video thumbnails load from YouTube's image host (`i.ytimg.com`) when the Detailed/Summary lists are shown; demo data uses locally generated placeholders instead.

## Run it

- **Web**: <https://rmofq.github.io/Youtube-Watch-History-Visualizer/> (GitHub Pages build of this repo)
- **Windows exe**: download the NSIS installer, MSI, or standalone zip (exe + yt-dlp sidecar) from [GitHub Releases](../../releases) (v1.0.0 assets). The exe requires the Microsoft Edge WebView2 runtime (preinstalled on Windows 11; the installer can fetch it). Binaries are unsigned, so Windows SmartScreen may warn on first run.

### Getting your Takeout file

1. Go to Google Takeout, select **YouTube and YouTube Music** → history (and optionally subtitles), and choose **JSON** export format if offered.
2. Download the zip and drop it onto the app (or use it with the exe’s desktop file dialog, which reopens at your last-used folder).

## Development

Prerequisites: Node 24 (CI pin; Node ≥22 works locally), npm. For the desktop shell additionally: Rust stable (MSVC target) and Visual Studio Build Tools with the C++ workload, plus WebView2.

```powershell
npm ci
npm run dev          # web dev server on http://localhost:5173
npm run tauri dev    # desktop shell (needs Rust + MSVC; run npm run fetch:yt-dlp once first)
npm run build        # typecheck + production web build
npm run build:pages  # Pages build (honors VITE_BASE)
npm test             # Vitest unit tests (synthetic fixtures only)
npm run typecheck    # vue-tsc --noEmit, must pass clean
npm run lint         # ESLint, 0 errors required
```

Notes:

- `npm run fetch:yt-dlp` downloads the pinned, checksum-verified `yt-dlp.exe` sidecar into `src-tauri/binaries/` (git-ignored; the release workflow fetches it in CI). The web build never needs it.
- `npm run generate:index` regenerates `docs/generated/` codebase indexes.
- Versioning for releases keeps `package.json`, `src-tauri/tauri.conf.json`, and `src-tauri/Cargo.toml` in sync; the release workflow verifies the tag matches all three, then attaches the NSIS/MSI/standalone assets to the GitHub Release.

## Stack

Vue 3 + TypeScript (strict) + Vite + Pinia · Apache ECharts (vue-echarts) · `@zip.js/zip.js` (entry-only extraction) · Tauri 2 for the Windows exe (pattern copied from the reference Lexinc project) · Vitest. See `docs/ARCHITECTURE.md` and `docs/MODULE_OWNERSHIP.md`.

## Workflow

This project uses the `-push` / `-release` / `-refactor` flow in `AI_WORKFLOW_HANDOFF.md` §3 and `CONTRIBUTING.md`: branch from `main` → PR → validation → squash-merge, with a `README.md` + `CHANGELOG.md` assessment on every PR.

## License

No license defined yet.
