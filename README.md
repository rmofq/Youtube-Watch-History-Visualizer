# Youtube Watch History Visualizer

Visualize your own YouTube watch history from a Google Takeout export — watches and total **video length** by day, month, and year, with a shareable summary card. Everything is parsed locally in your browser or in the desktop exe; nothing is uploaded.

## Features

- **Import**: drop a Google Takeout `.zip` containing `watch-history.json` (or `watch-history.html`), a raw JSON/HTML history file, a backup `.csv` exported from this app (see below), or several split Takeout zips at once. Search history is ignored. Rewatches are kept and counted as separate watches.
- **Detailed view**: All-time / by-year / by-month / by-day dashboard with dual-axis timelines (watches + total video length) — in All time, clicking the timeline drills month → week → day → hours (tooltips and breadcrumb/Zoom out controls explain and reverse it; drag/scroll still pans/zooms the axis when there are many buckets) — a GitHub-style calendar heatmap, weekday × hour heatmap, top channels (by watches and by length) with a Top channels list (representative video thumbnails — Takeout has no channel-logo data), treemap + donut share, duration histogram, most-rewatched and longest-video tables with video thumbnails and clickable channel names/icons (hovering a channel bar, slice, or block shows its representative video thumbnail + stats — click it to open the channel), a day list with thumbnails and channel labels, date/channel filters plus a YouTube / YouTube Music source filter, and a re-importable backup CSV export of the current scope. Synthetic demo data uses locally generated placeholder thumbnails (demo IDs are not real YouTube videos).
- **Summary view**: a screenshot-ready, four-page card set headed “{your name}’s Watch History” (the name/email label is yours to type — the Takeout file contains no account name): page 1 has headline totals, yearly bars, and highlights (favorite channel, peak hour, busiest year); page 2 ranks top channels by watches and by length; page 3 is most-rewatched; page 4 is longest videos. Download any page as PNG or all four at once. Pages 3–4 always include video titles and thumbnails; on page 1 they appear only when you opt in via “Include video titles and thumbnails”. Channel names are always shown.
- **Video lengths**: lengths are the full length of each video started (playback speed is not accounted for, and the UI labels them “video length”, never watch time).
  - **Desktop exe**: with a free YouTube Data API key set, the exe uses it by default — fastest and most reliable (50 videos per request; thousands in seconds). Without a key it falls back to the bundled yt-dlp sidecar (no setup, but slow: one page load per video — minutes to hours, rate-limit prone). Either way, lengths are cached on-device with in-app progress (no console window).
  - **Web (GitHub Pages)**: optional, using your own YouTube Data API v3 key (batched 50 IDs per request, `part=contentDetails` with a `fields` filter so each batch costs 1 quota unit and returns only durations). Lengths are cached on-device by video ID (in both the web version's browser storage and the exe's app storage, kept separately), so importing a different file that contains an already-known video reuses the local copy and only new videos are fetched; a backup CSV export carries known lengths between the web version and the exe. Videos YouTube omits (deleted, private, or live) are remembered as “unknown” on-device and skipped on future fetches/imports so dead IDs don't spend quota again — **Retry unknown lengths** re-checks them manually. If the daily quota runs out mid-fetch, the remaining batches stop immediately and every length fetched up to that point is saved.
  - Videos whose length is unavailable (deleted, private, live) are reported as unknown with a coverage percentage — never estimated. Videos longer than 100 hours (e.g. rolling livestreams) are excluded from length totals entirely, so one multi-thousand-hour stream cannot inflate them.
- **Timezone**: all day/month/year bucketing uses Philippine Time (Asia/Manila).
- **Privacy**: nothing is uploaded. After import, the analyzed data (watches + fetched lengths) is saved only on your device (up to 10 analyses) so any of them can be restored instantly from the Saved analysis dropdown — without re-importing or spending API quota again when the same file/data is imported (matched by a data fingerprint). Delete selected/all anytime via the dropdown, “Delete saved analyses”, or “Clear data”. Only preferences (display name, last folder, optional API key/proxy/provider choice) are stored otherwise, and only if you choose to remember them. Web deployments and exe updates do not clear this on-device data (storage keys and the exe app ID are stable across releases); the saved analyses are removed only by “Delete saved analyses” / “Clear data”, and the length cache only by explicitly clearing browser site data or deleting the exe's app data. A backup CSV export contains your full watch history plus lengths — treat it like the Takeout file itself and never commit or share it. Real-video thumbnails load from YouTube's image host (`i.ytimg.com`) when the Detailed/Summary lists are shown; demo data uses locally generated placeholders instead.

## Run it

- **Web**: <https://rmofq.github.io/Youtube-Watch-History-Visualizer/> (GitHub Pages build of this repo)
- **Windows exe**: download the NSIS installer, MSI, or standalone zip (exe + yt-dlp sidecar) from [GitHub Releases](../../releases) (v1.6.0 assets). The exe requires the Microsoft Edge WebView2 runtime (preinstalled on Windows 11; the installer can fetch it). Binaries are unsigned, so Windows SmartScreen may warn on first run.

### Getting your YouTube watch history (Google Takeout)

You only need to do this once — the app reads the file Google sends you; it cannot log into your account.

1. Open [Google Takeout](https://takeout.google.com/) and sign in with the Google account whose YouTube history you want.
2. Click **Deselect all** (so you don't download everything), then scroll down, tick **YouTube and YouTube Music**, and click **Next step**.
3. If a **Multiple formats** button appears, click it, set the YouTube format to **JSON** (HTML also works in this app, JSON is preferred), and click **OK**.
4. Choose **Send download link by email**, frequency **One-time export**, file type **.zip**, and a size you like (2 GB is fine). Click **Create export**.
5. Wait for Google's “Your export is ready” email (a few minutes), open it, and download the zip.
6. Drop the downloaded zip straight onto this app — no need to unzip it. (If you did unzip it, the file to drop is `watch-history.json` inside the `Takeout/YouTube and YouTube Music/history/` folder; the app also finds it inside the zip by filename.) Search-history files in the same export are ignored automatically.
7. Keep the zip private: it contains your full watch titles and timestamps. Never commit it to GitHub or share it. (For taking this app on the go, note that a backup CSV exported from the app can be imported on another device/browser instead.)

### Optional but recommended: creating your own YouTube Data API key (for video lengths)

Recommended in both the web version and the desktop exe: it's far faster and more reliable than yt-dlp (50 videos per request vs. one page load per video — seconds instead of minutes/hours). Without a key, the exe falls back to its slow built-in yt-dlp and the web version cannot fetch lengths at all. The key is free, takes a few minutes, and is only ever stored in your own browser/app if you tick “Remember this key on this device”.

1. Open [Google Cloud Console](https://console.cloud.google.com/) and sign in with your Google account.
2. Click the project name at the top, choose **New Project**, name it something like `Youtube Watch History Visualizer`, and click **Create**. Wait a few seconds, then make sure the new project is the one selected at the top.
3. In the search bar at the top, type `YouTube Data API v3`, open the result with that exact name, and click **Enable**.
4. In the left menu go to **APIs & Services → Credentials**, click **+ Create Credentials**, and choose **API key**.
5. Google shows your key — a long code starting with `AIza…` — copy it right away.
6. Back in this app, open **Video lengths**, paste the key into **YouTube Data API key**, and click **Fetch missing lengths**. If it fails immediately, wait a minute or two and try again; new keys can take a little time to start working.
7. Safety: treat the key like a password — never post it, share it, screenshot it, or put it on GitHub. (Optional hardening: in **Credentials**, click your key and restrict it to the **YouTube Data API v3** under API restrictions, and to this site's address under Website restrictions — only if you are comfortable, as a wrong restriction makes fetching fail until you undo it.)

The free daily allowance (10,000 units/day by default) is far more than personal use needs: the app asks about 50 videos per request, already-known lengths are reused from your local copy, and a backup CSV export carries lengths with it — so in practice you will rarely fetch anything twice.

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
