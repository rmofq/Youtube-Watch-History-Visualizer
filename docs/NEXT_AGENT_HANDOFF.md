# Next Agent Handoff — Youtube Watch History Visualizer

> Written at scaffold completion and updated post-merge (2026-12-12, scaffold PR #1 merged as `6ea1e6e`, Pages deploy verified green). Paste the prompt block to the next agent at the start of the next session. If this file is stale relative to `docs/AI_CONTEXT.md` / git, this file loses — update both in the same PR.

## Prompt for the next agent

```text
You are continuing work on Youtube Watch History Visualizer in
C:\Projects\Youtube Watch History Visualizer, a local-first tool that visualizes
a user's own YouTube watch history from a Google Takeout export (by day, month,
and year in Philippine Time), including total video-length statistics, delivered
as GitHub Pages + a Tauri Windows exe from one Vue 3/TypeScript codebase.

Current state: the application is implemented at v1.7.0 (latest GitHub
Release, built by release-tauri.yml with NSIS/MSI/standalone assets),
merged to main (scaffold PR #1 `6ea1e6e` plus follow-up PRs; feature
branches deleted), and live on GitHub Pages:
https://rmofq.github.io/Youtube-Watch-History-Visualizer/ (deploy run
48958323186 green after Pages was enabled with build_type=workflow;
index + JS/CSS assets verified HTTP 200). The app is complete: Vue 3 + Vite + Pinia
+ Apache ECharts frontend, zip/JSON+HTML Takeout ingestion (rewatches
preserved, search history ignored), PH-time analysis, Summary PNG window
plus Detailed All/Year/Month/Day dashboard with timeline drill-down zoom
(month → week → day → hour), re-importable backup CSV + on-device saved
analysis, yt-dlp sidecar lengths in
the exe (or BYO-key YouTube Data API as an explicit choice there too) and
optional BYO-key YouTube Data API lengths on the web, Tauri
2 shell (Lexinc pattern), Pages deploy workflow and release-tauri
workflow. Do not start new work directly on main — always branch → PR.

Before doing anything else, run this initialization sequence:
1. `git status` and `git branch --show-current` — report both. Preserve any
   existing staged/unstaged/untracked work; stage only files for the current task.
2. Read `AGENTS.md` and `CONTRIBUTING.md` in full. They are the project workflow
   and coding policy: branch → PR → validation → auto-merge via `gh pr merge`,
   mandatory README/CHANGELOG assessment per PR, never commit directly to main
   (the initial governance commit e44c303 was the sole bootstrap exception).
3. Read `docs/AI_CONTEXT.md` (runtime, commands, where things live, hard rules).
4. Read `docs/AGENT_HANDOFF.md` and this file (`docs/NEXT_AGENT_HANDOFF.md`).
5. Read `docs/CODEBASE_MAP.md` plus `docs/generated/FILE_INDEX.md` and
   `docs/generated/ENTRY_POINTS.md` for the real source layout; regenerate with
   `npm run generate:index` if they look stale. Treat generated files as
   navigation aids — verify against source before behavioral changes.
6. Read `docs/ARCHITECTURE.md` and `docs/MODULE_OWNERSHIP.md` (real layer map,
   file ownership, shared-file list).
7. Read only the `docs/agent-context/` brief for the domain the user's task
   touches (ingestion / analysis / visualization / state), not all four by default.
8. Read the relevant source files and tests for that domain before editing.
   Tests are synthetic-fixtures-only (Vitest); never commit a real Takeout file,
   a real API key, or a screenshot containing real titles/names (git-ignored
   guards exist — keep them).
9. Use the pinned runtime (Node 24 LTS in CI; local Node v24.5.0 is fine).
   For desktop work you also need Rust MSVC + VS2022 BuildTools C++ (installed
   on this machine during scaffold: rustup minimal in %USERPROFILE%\.cargo\bin,
   VC.Tools.x86.x64 + Windows11SDK.26100 components) and the yt-dlp sidecar via
   `npm run fetch:yt-dlp`. Web-only work needs neither.
10. Report back: current branch, owning domain for the task, what is already
    done vs. remaining, and your readiness. Then wait for the user's task.

Hard rules (do not relitigate): TS strict, no `any`, no comments unless asked;
thin composition root (src/state/store.ts + src/App.vue are wiring only — put
statistics in src/analysis/, parsing in src/ingestion/, chart shapes in
src/visualization/); no circular imports (analysis never imports the store/UI);
preserve public APIs/test expectations; run typecheck + lint (0 errors) + tests
+ production build before any PR/merge. Command semantics: -push = feature PR
flow, -release = same flow plus version bump kept in sync across package.json,
src-tauri/tauri.conf.json, src-tauri/Cargo.toml and a matching GitHub Release
that triggers release-tauri.yml, -refactor = same flow for internal changes.
```

## What was built (scaffold PR)

- **Frontend**: Vue 3 + TS strict + Vite + Pinia; ECharts 6 (`vue-echarts`) dashboards; `@zip.js/zip.js` entry-only zip extraction; `html-to-image` PNG export.
- **Ingestion** (`src/ingestion/`): `watch-history.json` (primary) and `watch-history.html` (best-effort PH-local parser) inside zips or raw; basename matching tolerates localized folders; 512 MB entry guard; malformed rows skipped+counted; missing channel → “Unknown channel”, never dropped; **rewatches preserved** (every record is an event); search history ignored. Also accepts the app's own backup `.csv` (`csv.ts`, raw or in a zip) with known lengths restored and no API quota spent. Synthetic demo data for preview.
- **Analysis** (`src/analysis/aggregates.ts`): pure PH-time (Asia/Manila) bucketing day/month/year; distinct-vs-rewatch counts; length sums with coverage (unknown excluded, never estimated); streaks; channel/video rankings; hour×weekday; duration histogram; filters.
- **UI**: import dropzone (+ native Tauri dialog with last-directory memory), display-name field (“{name}’s Watch History”), **Summary** window (screenshot/PNG, titles opt-in) and **Detailed** window (All/Year/Month/Day scopes, calendar heatmap, dual-axis timelines, treemap/donut/bars, tables + day list with video thumbnails and explicit channel labels, re-importable backup CSV export, date/channel filters). Import screen offers restoring the on-device saved analysis when one exists.
- **Video lengths**: provider interface `videoId → seconds`, plus a persisted provider choice (`auto`/`ytdlp`/`dataApi`, resolved in `videoLengths.ts`). Default (`auto`): BYO-key YouTube Data API whenever a key is set (web + exe; 50 IDs/call, concurrency 3, thousands in seconds) — yt-dlp is only the no-key exe fallback (bundled sidecar via Rust command: `CREATE_NO_WINDOW` + unbuffered output so no blank console window, per-video progress IPC, 50-URL batches, `--socket-timeout 10`, retries, per-batch wall-clock timeout + process kill + recursive bisection, 429/bot-check backoff with cancellable sleeps, optional user `--proxy`, cancel command). Explicit `ytdlp`/`dataApi` choices are still honored. On-device length cache merges by video ID; imported backup-CSV lengths and saved-analysis lengths merge the same way, so known videos never consume API quota again. UI labels “video length”, never watch time (speed 1.55×–4× unknowable).
- **Saved analyses** (`src/state/savedAnalysis.ts`): after import/fetch the analyzed events + lengths are auto-saved only on-device (list up to 10, deduped by data fingerprint, newest first; legacy single-snapshot key `ywhv.savedAnalysis` migrates to `ywhv.savedAnalyses` on first load; quota overflow drops oldest). Re-importing identical data reuses known lengths (merged across ALL snapshots) and flags the match; the Saved analysis dropdown (import panel + toolbar, `SavedAnalysesPicker.vue`) restores any saved analysis by fingerprint and can delete selected/all. Clear data deletes all snapshots too. Backup CSV export is the portable equivalent.
- **Desktop**: Tauri 2 shell copied from Lexinc (minimal `lib.rs` pattern, version-triple release check, NSIS/MSI + standalone zip), own icons (`npx tauri icon public/icon.png`), dialog capability, pinned yt-dlp 2026.07.04 fetched checksum-verified in CI and via `scripts/fetch-yt-dlp.ps1` locally (sidecar is git-ignored).
- **CI**: `deploy.yml` on push to main (Node 24, `build:pages`, confirmed `VITE_BASE=/Youtube-Watch-History-Visualizer/`); `release-tauri.yml` on published Releases.
- **Repo**: remote `rmofq/Youtube-Watch-History-Visualizer` (public) created; initial governance commit `e44c303` pushed as bootstrap; scaffold merged to `main` via PR #1 (`6ea1e6e`, feature branch deleted); Pages enabled with `build_type=workflow` after the first deploy failed with "Get Pages site failed" (Pages not enabled on the new repo) — `deploy.yml` now passes `enablement: true` to `actions/configure-pages` so a fresh repo self-enables; sample Takeout zip remains untracked/ignored. Cargo check passes with the MSVC environment (installed during scaffold).

## Standing decisions (locked — do not relitigate without the user)

Local-first/no backend; analyzed data + lengths persist only in the on-device saved-analysis snapshot and length cache (nothing uploaded, deletable anytime; backup CSVs are user-held files containing full history); PH timezone fixed `Asia/Manila`; counts labeled watches/length, never hours-watched; no bundled/shared API key, no app-provided proxies; username is a manual display label (Takeout contains no account name/email); unsigned exe acceptable for the personal/few-user audience.

## Remaining work (in order)

Scaffold validation, PR flow, merge, Pages verification, and the v1.7.0
GitHub Release are all done (typecheck/lint/tests/build/build:pages green
on the scaffold branch; local Tauri release build succeeded; PR #1
squash-merged; Pages deploy green and site/assets verified 200;
release-tauri.yml builds NSIS/MSI/standalone assets for published Releases).
For future releases: bump the version triple (`package.json`,
`src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` + lockfiles), move the
CHANGELOG Unreleased section under the new tag heading, merge via PR, then
publish the GitHub Release with the matching `vX.Y.Z` tag.

1. Optional follow-ups only when asked: clean-machine yt-dlp coverage check (Deno JS-runtime need), live data-API key smoke test, real HTML-format sample parser hardening, code-signing, license file.
