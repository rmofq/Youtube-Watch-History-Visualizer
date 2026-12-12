# AI WORKFLOW HANDOFF — Portable Agent Workflow Pack

> Purpose: a reusable workflow system to copy into **any** project so an AI
> agent works the same way everywhere: a fixed initialization sequence, three
> commands (`-push`, `-release`, `-refactor`), a validation gate, and a
> README+CHANGELOG mandate on every PR.
>
> **Reference project:** Lexinc (`C:\Projects\Lexinc`). Treat it as the source
> of truth for §1 — copy/adapt its files from there; do not edit Lexinc itself.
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

**Adoption status for this project (Youtube Watch History Visualizer, 2026-12-12):**
`deploy.yml` is adopted as an **inactive** reference pattern (header comment
marks it provisional); no published-release artifact workflow exists yet (the
Lexinc Tauri workflow is platform-specific and was not copied — define one at
scaffold/platform-decision time per §3 `-release`); `vite.config.ts` was not
copied (no build stack exists yet — its `VITE_BASE` pattern is recorded in
`docs/ARCHITECTURE.md`); `scripts/generate-agent-context.ts` is copied with
domain hints adapted to this project's proposed domains, and Lexinc's
game-specific scripts (normalize/verify-dict/balance-sim/render-interludes)
and contention script were not carried over (the latter needs git history;
revisit once history exists).

**Also bring from the target project itself:** manifests + lockfile, build/tool
configs, all source + assets, and its own CI workflows — §1 only seeds the
workflow/governance layer; the code comes from the target repo.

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
- Use the project's pinned runtime for validation (Node 20 in CI; align the
  local runtime before trusting local validation — see §6).
- Check the host shell first (Windows PowerShell 5.1: no `&&`; plain `curl`
  may alias to Invoke-WebRequest — use `curl.exe`).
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

Intended validation set, following the Lexinc reference project. **None of
these run yet** — there is no `package.json`/lockfile until the scaffold task.
Update this table (and `AGENTS.md` → Commands) in the scaffold PR.

| Action | Command |
|---|---|
| Dev server | `npm run dev` |
| Typecheck | `npm run typecheck` — must pass clean |
| Lint | `npm run lint` — 0 errors required (pre-existing warnings tolerated) |
| Tests | `npm test` — all must pass |
| Production build | `npm run build` (typecheck + build); `npm run build:pages` for the GitHub Pages base path once the Pages pattern is activated |
| Format | `npm run format` |
| Regenerate indexes | `npx tsx scripts/generate-agent-context.ts` (needs scaffold devDependencies `tsx`/`typescript`) |

Pinned runtime: Node 20 in CI (`.github/workflows/deploy.yml`). The adoption
host reported Node v24.5.0 / npm 11.5.1 — see §6 before trusting local runs.

**Before any PR/merge:** typecheck + lint + tests + production build.
Record environment gotchas (base paths, env vars, runtime) in §6.

---

## 5. Project snapshot (completed for this project, 2026-12-12)

- **Name / one-liner:** Youtube Watch History Visualizer — a tool to visualize a
  user's own YouTube watch history. Exact input format (e.g. a Google Takeout
  history export) and feature scope are to be confirmed in the first
  implementation task.
- **Stack:** TBD at scaffold. Target constraints already fixed: TypeScript
  strict, no `any`, tests with synthetic fixtures only. Reference pattern is
  Lexinc (Vue 3 + Vite + Pinia + Tailwind + Vitest, Node 20 CI) — a pattern to
  adopt or deliberately replace at scaffold, not a decision already made. No
  `package.json`, lockfile, or source exists at adoption.
- **Entry points:** None yet. Defined by the scaffold task (root app component /
  main module), then recorded here and in `docs/ARCHITECTURE.md`.
- **Composition root:** None yet. TBD at scaffold; must stay thin (state,
  initialization, wiring only — see `docs/ARCHITECTURE.md`).
- **Owning domains (proposed):** ingestion → history import/parsing into a
  normalized model; analysis → aggregation/statistics (pure functions);
  visualization/frontend → charts/timelines/components; state → composition
  root/store wiring and any persistence boundary. Detail (proposed) in
  `docs/MODULE_OWNERSHIP.md`; meeting it is a scaffold deliverable to confirm.
- **Shared services:** None yet. Candidates to define at scaffold: shared
  parsing utilities, config/constants, formatting. Privacy rule is already in
  force: never commit real history exports or secrets; synthetic fixtures only.
- **Shared / high-contention files:** None exist yet. Prospective single-owner
  files (name concretely at scaffold): composition root/store module, root app
  component, ingestion output model (shared contract), shared configuration,
  `package.json`/tooling config. Existing governance files (`AGENTS.md`,
  `CONTRIBUTING.md`, this handoff, `docs/*`) are integration-owner files.
- **Deploy targets:** Planned pattern: GitHub Pages via
  `.github/workflows/deploy.yml` (adopted, **inactive** until scaffold +
  remote + Pages exist; `VITE_BASE` value is provisional pending the real
  remote repo name — see §6). No desktop/release-artifact target defined yet;
  the `-release` artifact workflow is a scaffold/platform decision.
- **Repository state at adoption:** branch `main`, no commits, no remote,
  working tree contains only the adopted governance layer. Reference project
  Lexinc (`C:\Projects\Lexinc`) is read-only source-of-truth for §1; nothing
  under it was modified.

---

## 6. Gotchas (completed for this project, 2026-12-12 — record as you learn more)

One bullet per hard-won lesson. Categories to watch for in any project:

- **Case-sensitive paths/bases:** if a host/path is case-sensitive (e.g. static
  hosting subpaths), a wrong-case base path 404s all assets → blank page. Verify
  with `curl -I` on the exact referenced URLs after deploy. (Lexinc lesson:
  Pages base changed `/lexinc/` → `/Lexinc/` fixed a blank page.) For this
  project, `deploy.yml`'s provisional `VITE_BASE=/Youtube-Watch-History-Visualizer/`
  must be verified against the real remote repo name/casing before activation —
  there is no remote yet, so do not treat the folder name as proof.
- **Generated files:** if a manifest/index is generated at build time, commit it
  (so typecheck/tests pass on a clean clone) and regenerate via the build; add a
  dev watcher if files are dropped in by hand. Watch for line-ending phantom
  diffs on Windows (`git restore <file>` clears an empty diff). Here:
  `docs/generated/*` indexes were committed in their zero-source initial state;
  regenerate with `npx tsx scripts/generate-agent-context.ts` after scaffold
  (needs scaffold devDependencies).
- **Deploy-step races:** some deploy actions fetch a just-uploaded artifact and
  can fail transiently ("0 artifacts" / "duplicate artifact"). Re-running the
  *same* run accumulates artifacts — start a **fresh** run instead (manual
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
- **Runtime pin vs. local host (adoption-time discrepancy):** CI pins Node 20
  (`deploy.yml`), but the adoption host runs Node v24.5.0 / npm 11.5.1. Align
  the local runtime to Node 20 (or deliberately update the pin in the scaffold
  PR) before trusting local validation results; record the outcome here.
- **Empty-repo start:** at adoption this repo has branch `main` with **no
  commits and no remote**. The branch → PR → squash-merge flow needs an initial
  history: the first commit cannot be PR-merged into a nonexistent base, so
  its landing route (initial commit on `main` vs. bootstrap PR against a first
  commit) is a user decision to make with the first task — do not improvise it
  silently, and never thereafter commit directly to `main`.
- **No sync script exists (yet):** `CONTRIBUTING.md`'s marked shared
  merge-policy block was copied from Lexinc, but `C:\Projects\Sync-Contributing.ps1`
  and `C:\Projects\GITHUB_FLOW_TEMPLATE.md` do not exist at adoption time
  (verified). The copied block is operative as written; do not reference the
  missing script as if it works. If a sync mechanism is later provided,
  switch to regenerating via it instead of hand-editing the block.
- **Reference ≠ decision:** Lexinc's stack (Vue/Vite/Pinia/Tauri), its
  `vite.config.ts` playlist plugin, and its game scripts are reference
  patterns only for this project. Nothing about this app's framework, input
  format, or features is decided until the first implementation task says so
  — docs marking domains/paths "proposed/TBD" must be replaced with facts in
  the scaffold PR, not left as permanent hedges.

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

**Status for Youtube Watch History Visualizer adoption (2026-12-12):** item 1 done
(pack copied/adapted, §§2/4/5/6 completed); items 2–5 pending the scaffold
task (no `package.json` to install from, no commits/remote yet — see §6
"Empty-repo start"); item 3's §2 prompt was run at adoption and reported;
item 6 awaits the user's first task.

1. Copy this pack in; create the §1 files that are missing; fill §5–§6.
2. Install deps with the pinned runtime (`npm ci` / equivalent).
3. Paste the §2 prompt; the agent reports branch / domain / readiness.
4. Confirm a clean tree on `main` and the expected version.
5. Sanity: typecheck + tests pass; run dev and confirm the app loads.
6. Await the user's task; ship via `-push` / `-release` / `-refactor` (§3),
   always with README + CHANGELOG assessment.

---

*Portable workflow pack. Adopt it per project, fill §§5–6, and keep it current
in the same PRs that change workflows, ownership, or project state.*
