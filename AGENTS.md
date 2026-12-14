# AGENTS.md

## Shared GitHub Workflow

- Follow `AGENTS.md` and `CONTRIBUTING.md` in this project for GitHub branch, PR, review, merge, and completion steps.
- `CONTRIBUTING.md` contains a marked shared PR merge-policy block adapted from the Lexinc project (`C:\Projects\Lexinc`, read-only reference). Do not hand-edit that marked block; if a shared-template sync script becomes available in this workspace, synchronize it with that script instead. At adoption time no sync script exists at `C:\Projects\Sync-Contributing.ps1`, so the copied block is the operative policy until one is provided.

## Project

Youtube Watch History Visualizer: a local-first tool to visualize a user's own YouTube watch history from a Google Takeout export (`watch-history.json`/`watch-history.html` in a zip or raw), by day, month, and year in Philippine Time, including total video-length statistics (yt-dlp in the desktop exe, optional BYO-key YouTube Data API on the web), a shareable PNG summary, and a detailed ECharts dashboard. Ships as GitHub Pages + a Tauri Windows exe from one Vue 3/TypeScript codebase (v0.1.0).

**Status:** scaffolded and implemented. GitHub remote `rmofq/Youtube-Watch-History-Visualizer` exists (public for Pages; exact-case `VITE_BASE` confirmed). Real entry points, domains, and shared files are documented in `docs/ARCHITECTURE.md`, `docs/MODULE_OWNERSHIP.md`, and `docs/CODEBASE_MAP.md`; do not assume scaffold-era placeholders (`proposed` domains/layouts) are operative where those docs name real files.

## Commands

Scaffolded validation set (Node 24 LTS pin in CI; `engines >=22` locally):

- `npm run dev` - dev server (Vite, port 5173; also the Tauri `devUrl`)
- `npm run build` - typecheck (`vue-tsc`) + production build
- `npm run build:pages` - typecheck + Pages build honoring `VITE_BASE`
- `npm run typecheck` - typecheck, must pass clean
- `npm run lint` - lint, 0 errors required (pre-existing warnings tolerated)
- `npm test` - test suite (Vitest), all must pass
- `npm run format` - formatter (Prettier)
- `npm run generate:index` - regenerate `docs/generated/` codebase indexes
- `npm run fetch:yt-dlp` - fetch the pinned/checksum-verified yt-dlp sidecar for desktop dev (git-ignored binary)
- `npx tauri dev|build` - desktop shell (requires Rust MSVC toolchain + VS Build Tools)

## Git workflow — mandatory

- **Never commit or push directly to `main`.** Always branch from `main`, open a PR, run validation, and merge through the PR.
- `-push` — run the normal feature-branch, PR, checks, and merge flow; never push directly to `main`; assess and update `README.md` and `CHANGELOG.md`.
- `-release` — run the `-push` flow first (including the approved version bump kept in sync across `package.json`, `src-tauri/tauri.conf.json`, and `src-tauri/Cargo.toml`), then publish a GitHub Release whose tag matches that version; the published-release workflow (`.github/workflows/release-tauri.yml`) builds the Windows installers/standalone zip (with the pinned yt-dlp sidecar) and attaches them to the release; assess and update `README.md` and `CHANGELOG.md`.
- `-refactor` — run the same push workflow (branch → PR → checks → merge to `main`); use for internal-only changes (code audits, removing deprecated code, fixing performance issues) with no user-facing feature additions; assess and update `README.md` and add a meaningful `CHANGELOG.md` entry under `## Unreleased`.
- Every PR requires a `README.md` and `CHANGELOG.md` assessment; add a meaningful `CHANGELOG.md` entry under `## Unreleased` when applicable.
- Run typecheck, lint, tests, and the production build before proposing a PR or merge.

## Coding Standards

- TypeScript strict (target stack defined at scaffold time). No `any` (lint error).
- No comments unless explicitly requested.
- Preserve public APIs and existing test expectations.
- Follow the module boundaries defined in `docs/ARCHITECTURE.md` and `docs/MODULE_OWNERSHIP.md` once they name real files.

## Architecture Constraints

- Keep the composition root thin; feature logic belongs in its owning domain module (`src/ingestion/`, `src/analysis/`, `src/visualization/` + `src/components/`, `src/state/` — see `docs/MODULE_OWNERSHIP.md`).
- No circular imports. Domain modules must not import the composition root/store; they receive state through context interfaces or props passed by the root.
- Components call the store/root directly; UI/presentation stays separate from business logic.
- **Privacy:** a user's watch history is personal data. Never commit real history exports, screenshots containing them, or tokens/secrets. Tests must use small synthetic fixtures only.

## Agent Behavior

- Orchestrator plans/integrates. Frontend agent owns components. Domain-logic agent owns ingestion/analysis. QA owns tests. Refactoring agent owns module splits.
- Avoid editing same files concurrently. Assign shared files to one owner.
- Run typecheck + lint + tests after changes.
- **Correctness over speed**: Prefer fewer, correct changes over many changes with mistakes. Do not introduce sub-agents for routine or sequential work — sub-agents add coordination overhead and are only justified for genuinely independent, parallelizable tasks that can be verified separately. High-traffic shared files (once they exist: the composition root, the root app component, shared configuration) should be edited by a single owner; restructuring them is a deliberate, correctness-first decision, not a default.

### Task tracking (mandatory)

- Before starting any task with 3 or more distinct steps, create a todo list with the `todowrite` tool. Single trivial steps need no list.
- Exactly one todo is `in_progress` at a time; mark the next item `in_progress` immediately after completing the current one.
- Update the list in real time as work progresses — never batch completions at the end, and never mark an item `completed` before its work, including verification, is actually done.
- Add newly discovered steps to the list immediately instead of doing them untracked.
- When delegating to sub-agents, track each delegated track as a todo owned by the orchestrator until its result is integrated.
- At the end of the task, clear the list: every item `completed` (or `cancelled` if dropped) — never leave stale `pending` or `in_progress` items behind.

### Sub-agent delegation gate

- Delegate only for genuinely independent, separately verifiable parallel tasks with disjoint file ownership. Never delegate routine or sequential work.
- Freeze shared contracts before fan-out; shared/high-traffic files (composition root, root component, shared configuration, `package.json`/tooling config) remain single-owned by the orchestrator.
- Every delegation uses a self-contained brief: goal and done criteria, owned files, read-only context, frozen contracts, forbidden files, validation commands, and report format.
- Task-tool sub-agents share this worktree; Agent Manager worktree sessions only on explicit user request.

## Mandatory Development Rules

### File organization

- Every file must have a coherent responsibility.
- New functionality must belong to its appropriate domain module.
- UI components must remain separate from ingestion/analysis/business logic.
- Ingestion/parsing, analysis/aggregation, visualization, and state/persistence logic must remain organized by responsibility.
- Avoid unrelated business logic in existing large files.
- Follow established folder and naming conventions.
- Create new modules only when they provide genuine responsibility boundaries.
- Avoid creating unnecessary files solely to reduce line counts.

### Multi-agent independence

- New features should minimize shared-file modifications.
- Domain modules should have clear inputs, outputs, and interfaces.
- Avoid unnecessary cross-domain dependencies.
- Avoid circular imports.
- Keep implementation details inside their owning modules.
- Coordinate shared contract changes.

### Shared-file coordination

Once the scaffold exists, the following categories of files require additional review before modification (name the concrete files in `docs/MODULE_OWNERSHIP.md` at scaffold time):

- The composition root / store module
- The root app component
- Shared configuration and tuning constants
- `package.json` and other tooling configuration

For these files, agents must:

1. Identify affected consumers.
2. Determine whether changes can remain within an owning domain module.
3. Check for overlapping agent work.
4. Explain why a shared-file modification is necessary.
5. Coordinate integration when multiple domains are affected.

The composition root must remain primarily a wiring/integration boundary. New domain logic belongs in its owning module, with only necessary wiring exposed through the root.

### Before creating files

Agents must:

- Inspect existing modules.
- Search for duplicate functionality.
- Identify the correct domain owner.
- Follow naming conventions.
- Evaluate dependencies and consumers.
- Justify new abstractions.

### Before modifying files

Agents must:

- Understand the existing file's responsibilities.
- Inspect Git history when the file is a known contention hotspot.
- Determine whether the new functionality belongs elsewhere.
- Evaluate file overlap and integration risks.

### Completion requirements

Completed work must include:

- Correct module ownership.
- No unnecessary dependencies.
- No circular imports.
- Consistent shared interfaces.
- Meaningful tests.
- Typecheck, lint, tests, and build validation as applicable.
- Documentation updates when architecture or ownership changes.

## Future Feature Development Protocol

Before implementing a new feature, every coding agent must provide a brief implementation plan containing:

1. Feature responsibility.
2. Owning module.
3. Expected files to create.
4. Expected files to modify.
5. Shared dependencies.
6. Potential file overlap with other active agents.
7. Testing requirements.

The agent must inspect `docs/ARCHITECTURE.md`, `docs/MODULE_OWNERSHIP.md`, and `docs/MULTI_AGENT_READINESS.md` before implementation.

If a feature requires changes to a shared bottleneck, the agent must explain why and identify the integration requirements.

Ordinary isolated changes do not require additional approval.

## New Module Decision Rules

A new module is justified when:

- It represents a distinct responsibility.
- It can be independently understood and maintained.
- It has identifiable inputs and outputs.
- It reduces unrelated responsibilities in an existing module.
- It creates a meaningful ownership boundary.
- It reduces future file contention.

A new module is generally unnecessary when:

- It only wraps a single trivial function.
- It creates additional indirection without improving separation.
- It splits one cohesive feature across too many files.
- It duplicates existing functionality.
- It introduces unnecessary shared interfaces.

The goal is cohesive modularity, not maximum file count.

## Git History and Contention Awareness

Agents must consider Git history when:

- Modifying high-traffic files.
- Changing shared contracts.
- Adding cross-domain functionality.
- Refactoring existing architecture.
- Assigning work to multiple agents.

Use the project contention reports when available. (None exist yet; this repository has no history at adoption time.)

Distinguish:

- Frequently modified files.
- Frequently co-modified files.
- Actual branch overlap.
- Actual merge conflicts.
- Genuine concurrent editing.

Historical commit frequency and co-change are correlations, not proof of simultaneous editing. Branch refs do not establish concurrent editing.

## Documentation Consistency

The four governance documents must agree:

- `AGENTS.md` defines mandatory rules.
- `docs/ARCHITECTURE.md` explains implementation structure.
- `docs/MODULE_OWNERSHIP.md` defines ownership boundaries.
- `docs/MULTI_AGENT_READINESS.md` explains parallel-development procedures.

Avoid copying entire sections between documents. Use references where possible. If a module moves or a responsibility changes, update the relevant documentation.

## Session Continuity

- At the start of a new workspace session, run the initialization sequence in `AI_WORKFLOW_HANDOFF.md` §2 (git status/branch → `AGENTS.md` → `CONTRIBUTING.md` → `docs/AI_CONTEXT.md` → handoffs → `docs/CODEBASE_MAP.md` + `docs/generated/*` indexes → owning-domain doc → relevant sources/tests). Preserve existing staged, unstaged, and untracked work; stage only files intended for the current task.
- Treat `AGENTS.md` and `CONTRIBUTING.md` as project workflow and coding policy. Treat architecture and ownership documents as implementation constraints. Treat design notes as evolving guidance: the user's current feature request may change the initial design, and the implementation should update relevant documentation when appropriate.
- Use the project's pinned runtime for validation (Node 20 in CI per `.github/workflows/deploy.yml`; see the local-runtime note in `docs/AI_CONTEXT.md`).
- Follow `CONTRIBUTING.md` command semantics: `-push` runs the feature-branch/PR/checks/merge flow without building release artifacts; `-release` runs that flow first, then publishes a GitHub Release; `-refactor` runs the same push workflow for internal code changes with no user-facing features. All three require `README.md` and `CHANGELOG.md` assessment and updates as applicable.
- Never include unrelated working-tree changes in a feature commit or discard them to make the tree clean.
