# Next Agent Handoff — Youtube Watch History Visualizer

> Written at scaffold completion (2026-12-12). Paste the prompt block to the next agent at the start of the next session. If this file is stale relative to `docs/AI_CONTEXT.md` / git, this file loses — update both in the same PR.

## Prompt for the next agent

```text
You are continuing work on Youtube Watch History Visualizer in
C:\Projects\Youtube Watch History Visualizer, a local-first tool that visualizes
a user's own YouTube watch history from a Google Takeout export (by day, month,
and year in Philippine Time), including total video-length statistics, delivered
as GitHub Pages + a Tauri Windows exe from one Vue 3/TypeScript codebase.

Current state: the application is implemented at v0.1.0 and live on branch
feat/youtube-watch-history-visualizer. Check `git status` / `git log --oneline -10`
first — if the scaffold PR has merged, you are on main and the app is complete:
Vue 3 + Vite + Pinia + Apache ECharts frontend, zip/JSON+HTML Takeout ingestion
(rewatches preserved, search history ignored), PH-time analysis, Summary PNG
window plus Detailed All/Year/Month/Day dashboard, yt-dlp sidecar lengths in the
exe and optional BYO-key YouTube Data API lengths on the web, Tauri 2 shell
(Lexinc pattern), Pages deploy workflow and release-tauri workflow. If the PR
has not merged yet, finish that flow first (see docs/NEXT_AGENT_HANDOFF.md
"Remaining work") — do not start new work on main.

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
- **Ingestion** (`src/ingestion/`): `watch-history.json` (primary) and `watch-history.html` (best-effort PH-local parser) inside zips or raw; basename matching tolerates localized folders; 512 MB entry guard; malformed rows skipped+counted; missing channel → “Unknown channel”, never dropped; **rewatches preserved** (every record is an event); search history ignored. Synthetic demo data for preview.
- **Analysis** (`src/analysis/aggregates.ts`): pure PH-time (Asia/Manila) bucketing day/month/year; distinct-vs-rewatch counts; length sums with coverage (unknown excluded, never estimated); streaks; channel/video rankings; hour×weekday; duration histogram; filters.
- **UI**: import dropzone (+ native Tauri dialog with last-directory memory), display-name field (“{name}’s Watch History”), **Summary** window (screenshot/PNG, titles opt-in) and **Detailed** window (All/Year/Month/Day scopes, calendar heatmap, dual-axis timelines, treemap/donut/bars, tables, day list, CSV export, date/channel filters).
- **Video lengths**: provider interface `videoId → seconds`. Exe: bundled yt-dlp sidecar via Rust command (50-URL batches, `--socket-timeout 10`, retries, per-batch wall-clock timeout + process kill + recursive bisection, 429/bot-check backoff with cancellable sleeps, optional user `--proxy`, progress IPC channel, cancel command). Web: YouTube Data API v3, 50 IDs/call, concurrency 3, BYO key only (never committed/embedded), session-or-remembered preference. On-device length cache merges by video ID. UI labels “video length”, never watch time (speed 1.55×–4× unknowable).
- **Desktop**: Tauri 2 shell copied from Lexinc (minimal `lib.rs` pattern, version-triple release check, NSIS/MSI + standalone zip), own icons (`npx tauri icon public/icon.png`), dialog capability, pinned yt-dlp 2026.07.04 fetched checksum-verified in CI and via `scripts/fetch-yt-dlp.ps1` locally (sidecar is git-ignored).
- **CI**: `deploy.yml` on push to main (Node 24, `build:pages`, confirmed `VITE_BASE=/Youtube-Watch-History-Visualizer/`); `release-tauri.yml` on published Releases.
- **Repo**: remote `rmofq/Youtube-Watch-History-Visualizer` (public) created; initial governance commit `e44c303` pushed as bootstrap; sample Takeout zip remains untracked/ignored. Cargo check passes with the MSVC environment (installed during scaffold).

## Standing decisions (locked — do not relitigate without the user)

Local-first/no backend; memory-only history records (only opt-in preferences + length cache persist on-device); PH timezone fixed `Asia/Manila`; counts labeled watches/length, never hours-watched; no bundled/shared API key, no app-provided proxies; username is a manual display label (Takeout contains no account name/email); unsigned exe acceptable for the personal/few-user audience.

## Remaining work (in order)

1. Finish validation on the scaffold branch: `npm run format`, lint (0 errors), `npm test`, `npm run build`, `npm run build:pages`, and a local `npx tauri build` smoke test (MSVC env via `vcvars64.bat`, cargo on PATH).
2. Push `feat/youtube-watch-history-visualizer`, open the PR with the standard policy body, run CI, auto-merge (`gh pr merge <n> --squash --auto --delete-branch`), update this handoff to the post-merge `main` state.
3. After merge, verify the Pages deploy is green and `curl -I https://rmofq.github.io/Youtube-Watch-History-Visualizer/` plus its assets return 200 (exact-case base path; 404 ⇒ blank page — see `AI_WORKFLOW_HANDOFF.md` §6).
4. Optional follow-ups only when asked: clean-machine yt-dlp coverage check (Deno JS-runtime need), live data-API key smoke test, real HTML-format sample parser hardening, code-signing, license file.
