# AI WORKFLOW HANDOFF — Portable Agent Workflow Pack

> Purpose: a reusable workflow system to copy into **any** project so an AI
> agent works the same way everywhere: a fixed initialization sequence, three
> commands (`-push`, `-release`, `-refactor`), a validation gate, and a
> README+CHANGELOG mandate on every PR. Includes mandatory todo tracking for
> multi-step tasks and sub-agent delegation for genuinely parallel work (§9).
>
> **Reference project:** Lexinc (`C:\Projects\Lexinc`). Treat it as the source
> of truth for §1 — copy/adapt its files from there; do not edit Lexinc itself.
>
> **Additional reference project:** Youtube Watch History Visualizer —
> https://github.com/rmofq/Youtube-Watch-History-Visualizer (local
> `C:\Projects\Youtube Watch History Visualizer`). Same Vue 3 + TypeScript +
> Tauri + GitHub Pages stack; secondary read-only reference for stack-specific
> patterns Lexinc does not cover the same way (e.g. `scripts/fetch-yt-dlp.ps1`,
> `.github/workflows/release-tauri.yml`, `VITE_BASE` handling) — never an
> override for Lexinc governance files, and never modified either.
>
> **How to adopt:** copy this file into the new project (root or `docs/`), then
> copy/adapt the reference files listed in §1 from the reference project and fill
> the per-project sections. §§5–6 are per-project fill-ins.

---

## 1. Reference files to copy (from the source project)

The workflow is defined by the **Lexinc** repo. Copy these files from there
(source root: `C:\Projects\Lexinc`) into the new project and adapt:

**Repository root** (copy from Lexinc root)

- `AGENTS.md` — agent rules, code standards, shared-file coordination
- `CONTRIBUTING.md` — GitHub workflow + PR merge policy. Do **not** hand-edit a
  marked shared merge-policy block; regenerate it with the project's sync script.
- `README.md` — overview, setup, scripts, usage
- `CHANGELOG.md` — `## Unreleased` on top, then `## vX.Y.Z - YYYY-MM-DD` sections

**`docs/`** (copy from Lexinc `docs/`)

- `docs/AI_CONTEXT.md` — compact briefing (agent reads this first)
- `docs/NEXT_AGENT_HANDOFF.md` — the source project's own handoff (template)
- `docs/AGENT_HANDOFF.md` — handoff template / running history
- `docs/ARCHITECTURE.md` — entry points, composition root, module boundaries
- `docs/MODULE_OWNERSHIP.md` — owning domain per file/module
- `docs/CODEBASE_MAP.md` — navigation map ("where is X?")
- `docs/MULTI_AGENT_READINESS.md` — parallel-agent procedures
- `docs/agent-context/*.md` — one per domain (read only the relevant one)
- `docs/generated/*.md` — file/import/entry-point indexes (regenerate with the
  project's script after structural changes)
  **Tooling references** (copy/adapt from Lexinc)

- `.github/workflows/deploy.yml` — Pages deploy (push-to-`main` +
  `workflow_dispatch` for manual redeploy recovery)
- `.github/workflows/release-tauri.yml` — published-release artifact builder
  (rename/replace for the target project's platform)
- `vite.config.ts` — build config; Lexinc's playlist auto-discovery plugin is a
  reference pattern for any "drop files in a folder" codegen
- `scripts/` — helper scripts (e.g. contention/doc generators)

**Adoption status for this project (Youtube Watch History Visualizer, updated
2026-12-12 at scaffold):** `deploy.yml` is adopted and active (Node 24 pin;
`build:pages` honors the confirmed `VITE_BASE`); a published-release artifact
workflow exists (`.github/workflows/release-tauri.yml`, adapted from Lexinc's
Tauri workflow — version-triple check, pinned yt-dlp sidecar download with
checksum verification, NSIS/MSI/standalone assets); `vite.config.ts` adopts
Lexinc's `VITE_BASE || "./"` pattern without the playlist plugin (project-
specific); `scripts/generate-agent-context.ts` is copied with domain hints
adapted to this project's real domains, and Lexinc's game-specific scripts
(normalize/verify-dict/balance-sim/render-interludes) and contention script
were not carried over (the latter needs git history; revisit once history
exists — it now does).

**Also bring from the target project itself:** manifests + lockfile, build/tool
configs, all source + assets, and its own CI workflows — §1 only seeds the
workflow/governance layer; the code comes from the target repo. Before copying,
inspect matching files already present in the target workspace: preserve
project-specific content that is already there and merge rather than overwrite.

---

## 2. Initialization prompt (paste to the agent in the new project)

```
You are continuing work on Youtube Watch History Visualizer (stack TBD at scaffold;
greenfield at adoption — see §5 below and docs/AI_CONTEXT.md "Status at adoption").

Before changing code, run this exact initialization sequence and report back:

1. Run `git status` and `git branch --show-current`. Preserve existing staged,
   unstaged, and untracked work. Stage only files intended for the current task.
2. Read `AGENTS.md`.
3. Read `CONTRIBUTING.md`.
4. Read `docs/AI_CONTEXT.md` (the compact briefing).
5. Read `docs/AGENT_HANDOFF.md` and `docs/NEXT_AGENT_HANDOFF.md` if present.
6. Consult `docs/CODEBASE_MAP.md` and the `docs/generated/*` indexes to locate
   files. Do NOT read every Markdown file or source file indiscriminately.
7. Identify the owning domain from `docs/MODULE_OWNERSHIP.md` (proposed domains:
   ingestion, analysis, visualization/frontend, state).
8. Read `docs/agent-context/<domain>.md` for the relevant domain only.
9. Inspect the relevant source files, tests, dependencies, and callers.
10. Report back: branch, owning domain, completed/remaining work, and
    readiness to proceed. Wait for the user's task before implementing.

Hard rules (do not violate):
- Never commit or push directly to `main`. Branch → PR → validation →
  squash-merge via PR. Use `gh` for PRs/releases.
- Keep the composition root thin; feature logic belongs in its owning module.
  No circular imports. Domain modules must not import the composition
  root/store; they receive state through context interfaces or props.
  Components call the store/root directly; UI stays separate from
  ingestion/analysis business logic.
- Privacy: never commit real YouTube watch-history exports, screenshots
  containing them, or tokens/secrets. Tests use synthetic fixtures only.
- TypeScript strict, no `any` (per `AGENTS.md`). No comments unless
  explicitly requested.
- Every PR requires a `README.md` + `CHANGELOG.md` assessment (see §3).
- Use the project's pinned runtime for validation (Node 24 LTS in CI; see §6).
- Check the host shell first (Windows PowerShell 5.1: no `&&`; plain `curl`
  may alias to Invoke-WebRequest — use `curl.exe`).
- Track multi-step work (3+ steps) with the todo tool: create the list before
  starting, exactly one item in progress, update in real time, and clear it
  (every item completed or cancelled) at the end — never stale items (§9).
- Run the reference-project governance consistency check at session start
  (default reference: Lexinc): compare the shared md set (AGENTS.md,
  CONTRIBUTING.md, shared docs/*.md) for structural and rule gaps; treat the
  most recently modified copy only as a candidate source (verify by role +
  content diff — the reference project is not an authority over this project's
  project-specific facts); sync only broader project-agnostic rules into the
  copy missing them; never copy project-specific content (module names, paths,
  stack specifics, ports, version pins); report unclear cases instead of
  copying.
- Sub-agent delegation only for genuinely independent, separately verifiable
  parallel tasks with disjoint file ownership (§9); Agent Manager worktrees
  only on explicit user request.
```

---

## 3. Workflows — `-push`, `-release`, `-refactor`

These are **commands**: invoking one triggers its full process. All three share
**branch from `main` → PR → validation → squash-merge**. Never push to `main`.
Every PR requires a `README.md` + `CHANGELOG.md` assessment and a meaningful
`CHANGELOG.md` entry under `## Unreleased`.

### `-push` — normal feature flow (no release artifacts)

1. `git checkout -b <type>/<slug>` from `main` (`feat/`, `fix/`, `docs/`, …).
2. Implement; stage only intended files.
3. Assess & update `README.md`; add a `CHANGELOG.md` entry under `## Unreleased`.
4. Validate: typecheck, lint (0 errors), tests, production build — all pass.
5. Commit (conventional style), push, open PR (`gh pr create --base main`).
6. Squash-merge (`gh pr merge <num> --squash`); fast-forward local `main`,
   delete the branch, verify a clean tree.

### `-release` — `-push` flow + published Release (with built artifacts)

1. Run the full `-push` flow, plus a version bump in the same PR: one version
   across every manifest the project declares (once scaffolded: `package.json`,
   lockfile, and any app/desktop config the scaffold establishes). Change the
   version **only** for an approved release.
2. Move `## Unreleased` entries under `## vX.Y.Z - YYYY-MM-DD` (leave an empty
   `## Unreleased`); update the `README.md` version string to match.
3. Validate, PR, squash-merge exactly as `-push`.
4. Publish: `gh release create vX.Y.Z --title "vX.Y.Z" --generate-notes`. The tag
   must match the package version; the release workflow builds and attaches
   platform artifacts (installers/executables) automatically. Manual workflow
   dispatch is only to rebuild assets for an existing tag.

### `-refactor` — same flow, internal-only changes

Identical mechanics. Use for audits, dead-code removal, performance fixes, and
tooling/doc changes — **no user-facing features**. Still needs a `CHANGELOG.md`
entry (usually `Changed`/`Fixed`).

### PR merge policy

- Prefer squash: `gh pr merge <PR_NUMBER> --auto --squash`.
- No `--admin` bypass unless the user explicitly approves.
- After merge: PR state `MERGED`, fetch + fast-forward `main`, delete branch,
  confirm a clean tree.

---

## 4. Commands & validation (completed for this project, 2026-12-12)

Validation set for this project (scaffolded 2026-12-12; also in `AGENTS.md` →
Commands, kept in sync in the same PR):

| Action                | Command                                                                                   |
| --------------------- | ----------------------------------------------------------------------------------------- |
| Dev server            | `npm run dev`                                                                             |
| Typecheck             | `npm run typecheck` — must pass clean                                                     |
| Lint                  | `npm run lint` — 0 errors required (pre-existing warnings tolerated)                      |
| Tests                 | `npm test` — all must pass                                                                |
| Production build      | `npm run build` (typecheck + build); `npm run build:pages` for the GitHub Pages base path |
| Format                | `npm run format`                                                                          |
| Regenerate indexes    | `npm run generate:index`                                                                  |
| Desktop sidecar (dev) | `npm run fetch:yt-dlp`                                                                    |

Pinned runtime: Node 24 LTS in CI (`.github/workflows/deploy.yml`,
`.github/workflows/release-tauri.yml`); local host Node v24.5.0 / npm 11.5.1.

**Before any PR/merge:** typecheck + lint + tests + production build.
Record environment gotchas (base paths, env vars, runtime) in §6.

---

## 5. Project snapshot (completed for this project, updated 2026-12-12 at scaffold)

- **Name / one-liner:** Youtube Watch History Visualizer — a local-first tool
  visualizing a user's own YouTube watch history from a Google Takeout export
  (`watch-history.json`/`watch-history.html`), by day/month/year in Philippine
  Time, with video-length statistics, a PNG summary, and a detailed dashboard.
- **Stack:** Vue 3 + TypeScript strict + Vite + Pinia + Apache ECharts +
  `@zip.js/zip.js` + Tauri 2 (pattern copied from Lexinc) + Vitest; Node 24 LTS
  CI pin. No `any` (lint error); synthetic test fixtures only.
- **Entry points:** `src/main.ts` (bootstrap), `src/App.vue` (root shell),
  `src/state/store.ts` (Pinia composition root), `src-tauri/src/main.rs`.
- **Composition root:** `src/state/store.ts` + `src/App.vue`, kept thin —
  wiring/state only; statistics live in `src/analysis/`, parsing in
  `src/ingestion/`, chart shapes in `src/visualization/`.
- **Owning domains (real):** ingestion (`src/ingestion/` — normalized model,
  zip/JSON/HTML parsing, length providers), analysis (`src/analysis/` — pure
  aggregates), visualization (`src/visualization/` + `src/components/`), state
  (`src/state/`). Detail in `docs/MODULE_OWNERSHIP.md`.
- **Shared services:** `WatchEvent` + PH-time helpers (`src/ingestion/model.ts`,
  cross-domain contract), ECharts option builders (`src/visualization/chartOptions.ts`),
  display formatting (`src/visualization/format.ts`). Privacy rule in force:
  never commit real history exports or secrets; synthetic fixtures only.
- **Shared / high-contention files (single-owner):**
  `src/state/store.ts`, `src/App.vue`, `src/ingestion/model.ts`, `package.json`
  - lockfile/tooling configs, and the version triple `package.json` /
    `src-tauri/tauri.conf.json` / `src-tauri/Cargo.toml`. Governance files are
    integration-owner files.
- **Deploy targets:** GitHub Pages via `.github/workflows/deploy.yml` (Node 24,
  `VITE_BASE=/Youtube-Watch-History-Visualizer/` confirmed against the remote)
  and Windows desktop releases via `.github/workflows/release-tauri.yml`
  (NSIS/MSI/standalone zip with pinned yt-dlp sidecar, on published Releases).
- **Repository state:** branch `main` at `e44c303` (initial governance
  commit) plus `6ea1e6e` (scaffold PR #1 squash-merge; feature branch
  `feat/youtube-watch-history-visualizer` deleted) on `origin`
  (`rmofq/Youtube-Watch-History-Visualizer`, public). GitHub Pages is
  enabled (`build_type=workflow`) and the post-merge deploy is verified
  green with the site/assets returning HTTP 200 — the first deploy failed
  until Pages was enabled on the new repo, so `deploy.yml` now passes
  `enablement: true` to `actions/configure-pages`. No GitHub Release has
  been published yet. Future work branches from `main` via PR. Reference
  project Lexinc (`C:\Projects\Lexinc`) remains read-only.

---

## 6. Gotchas (completed for this project, 2026-12-12 — record as you learn more)

One bullet per hard-won lesson. Categories to watch for in any project:

- **Case-sensitive paths/bases:** if a host/path is case-sensitive (e.g. static
  hosting subpaths), a wrong-case base path 404s all assets → blank page. Verify
  with `curl -I` on the exact referenced URLs after deploy. (Lexinc lesson:
  Pages base changed `/lexinc/` → `/Lexinc/` fixed a blank page.) For this
  project, `deploy.yml`'s `VITE_BASE=/Youtube-Watch-History-Visualizer/` was
  confirmed exact-case against the created remote `rmofq/Youtube-Watch-History-Visualizer`
  at scaffold; re-verify with `curl -I` after the first Pages deploy anyway.
- **Generated files:** if a manifest/index is generated at build time, commit it
  (so typecheck/tests pass on a clean clone) and regenerate via the build; add a
  dev watcher if files are dropped in by hand. Watch for line-ending phantom
  diffs on Windows (`git restore <file>` clears an empty diff). Here:
  `docs/generated/*` indexes were committed in their zero-source initial state
  at adoption, then regenerated with `npx tsx scripts/generate-agent-context.ts`
  during the scaffold PR (24 file records, 0 import cycles); regenerate after
  structural changes (needs devDependencies).
- **Deploy-step races:** some deploy actions fetch a just-uploaded artifact and
  can fail transiently ("0 artifacts" / "duplicate artifact"). Re-running the
  _same_ run accumulates artifacts — start a **fresh** run instead (manual
  dispatch via `workflow_dispatch`, or a new merge). Enable `workflow_dispatch`
  for on-demand redeploys. (Adopted in `deploy.yml` from the Lexinc pattern.)
- **Shell differences:** confirm the host shell before chaining commands
  (PowerShell 5.1 on this host: no `&&`; use `; if ($?) { ... }`; plain `curl`
  may alias to `Invoke-WebRequest` — use `curl.exe`).
- **Ordering contracts:** if a scheduler/config treats item `[0]` specially
  (e.g. "plays first" in the Lexinc music scheduler), pin that item in any
  codegen that reorders the list. Generalized lesson for this project: before
  adding any codegen/sorting that feeds an index-sensitive consumer, check
  whether position 0 (or any position) carries special meaning.
- **Privacy (this project's cardinal gotcha):** a user's YouTube watch history
  is personal data. Never commit real history exports (or screenshots
  containing them), tokens, or secrets — in git history, fixtures, docs, or
  PRs. Tests use small synthetic fixtures only. `.gitignore` guards common
  local-data names (`imports/`, `*.local.json|html|csv`); that is a backstop,
  not a license to drop real exports anywhere in the tree.
- **Runtime pin vs. local host (resolved at scaffold):** CI was updated from
  Node 20 (EOL 2026-04-30) to the Node 24 LTS pin in both workflows; the local
  host runs Node v24.5.0 / npm 11.5.1, matching the pin's major. Do not
  downgrade the pin back to 20.
- **Empty-repo start (resolved):** the first commit (`e44c303`, governance
  layer) landed directly on `main` as the bootstrap exception — a PR needs an
  existing base — and was pushed to the new remote. The scaffold application
  work merged via PR #1 (`6ea1e6e`) and its feature branch was deleted; never
  commit directly to `main` thereafter.
- **Pages not enabled on a new repo (resolved):** the first post-merge Pages
  deploy failed in `actions/configure-pages` ("Get Pages site failed …
  HttpError: Not Found") because Pages had never been enabled on the new
  repository. Enabled via the API (`POST /repos/{owner}/{repo}/pages` with
  `build_type=workflow`), re-ran the deploy green, and set
  `enablement: true` on the `configure-pages` step so a fresh repo
  self-enables instead of failing the first deploy.
- **No sync script exists (yet):** `CONTRIBUTING.md`'s marked shared
  merge-policy block was copied from Lexinc, but `C:\Projects\Sync-Contributing.ps1`
  and `C:\Projects\GITHUB_FLOW_TEMPLATE.md` do not exist at adoption time
  (verified). The copied block is operative as written; do not reference the
  missing script as if it works. If a sync mechanism is later provided,
  switch to regenerating via it instead of hand-editing the block.
- **Reference ≠ decision (resolved at scaffold):** Lexinc's stack choices were
  evaluated and deliberately adopted where recorded in
  `docs/ARCHITECTURE.md` (Vue/Vite/Pinia/Tauri patterns, `VITE_BASE` handling),
  with project-specific adaptations (yt-dlp sidecar, length providers,
  ECharts). The playlist plugin and game scripts were not carried over.

---

## 7. Coding standards (generic)

- Follow the language's strict mode; no `any`/unsafe casts (lint error).
- No comments unless explicitly requested.
- Preserve public APIs and existing test expectations.
- New features: name the owning domain first; prefer a domain module over
  growing the composition root. Avoid cross-domain coupling and circular imports.
- Keep UI/presentation separate from business logic; keep transient UI
  (toasts/modals) from covering primary interactive surfaces.
- Run typecheck + lint + tests after changes; production build before PR/merge.
- Never commit secrets; never store tokens in files, history, or remote URLs.

---

## 8. First actions in a new workspace (checklist)

**Status for Youtube Watch History Visualizer (updated 2026-12-12
post-merge):** items 1–5 done (pack adopted; remote created and initial `main`
commit pushed; deps installed from the lockfile; §2 prompt run at adoption;
validation green and scaffold PR #1 merged, Pages deploy verified); item 6 is
the standing rule for all future work.

1. Copy this pack in; create the §1 files that are missing; fill §5–§6.
2. Install deps with the pinned runtime (`npm ci` / equivalent).
3. Paste the §2 prompt; the agent reports branch / domain / readiness.
4. Confirm a clean tree on `main` and the expected version.
5. Sanity: typecheck + tests pass; run dev and confirm the app loads.
6. Await the user's task; ship via `-push` / `-release` / `-refactor` (§3),
   always with README + CHANGELOG assessment.

---

## 9. Task tracking & sub-agent delegation

**Todo tracking (mandatory):** before any task with 3+ distinct steps, create a
todo list (`todowrite`); exactly one item `in_progress` at a time; update in real
time — never batch completions, never mark an item complete before its work
(including verification) is done; add newly discovered steps immediately; clear
the list at the end (every item `completed` or `cancelled` — never leave stale
`pending`/`in_progress` items). Single trivial steps need no list. This rule
belongs in every project's `AGENTS.md` and in the global Kilo `AGENTS.md`.

**Sub-agent delegation:** delegate only when the work splits into genuinely
independent, separately verifiable tracks with disjoint file ownership; freeze
shared contracts before fan-out; keep shared/high-traffic files single-owned.
Never delegate routine or sequential work. Mechanisms: Task-tool sub-agents
(`explore` for read-only research, `general` for multi-step execution, custom
`.kilo/agent/*.md` profiles) by default; Agent Manager worktrees only on
explicit user request. Every brief is self-contained (goal, owned files, frozen
contracts, verification steps); launch concurrently and do not poll; the
orchestrator integrates results and tracks each delegated track as a todo until
integrated.

**Copies stay in sync:** maintained skill copies live in `C:\Projects\skill-*.md`
with installed copies under `~/.config/kilo/skill/*/SKILL.md` — edit both
together (the `C:\Projects` copies carry the NOTE pointer and are canonical).
This handoff likewise exists canonically at `C:\Projects\AI_WORKFLOW_HANDOFF.md`
plus an adapted copy in each adopted project — apply generic workflow changes
to both, preserving per-project sections (§§5–6 and adoption notes).
Canonical copies are authoritative during maintenance; installed/mirror
copies are derived — diff and report discrepancies, never auto-promote by
timestamp (see the `sync-skills` skill's authority model; the private mirror
repo is its portability snapshot).

---

_Portable workflow pack. Adopt it per project, fill §§5–6, and keep it current
in the same PRs that change workflows, ownership, or project state._
