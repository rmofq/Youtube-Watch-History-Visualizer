# AI_CONTEXT.md — Project Briefing for New AI Agents

This is the primary project briefing. Read it first when starting a new agent session. It references other documents rather than duplicating them.

## Project Purpose

Youtube Watch History Visualizer is a tool to visualize a user's own YouTube watch history. The exact input format (e.g. a Google Takeout history export) and feature scope are **to be confirmed in the first implementation task** — do not assume them.

## Status at adoption (read this before assuming anything exists)

- **Greenfield repository.** At adoption it contains only the workflow/governance layer: `AGENTS.md`, `CONTRIBUTING.md`, `README.md`, `CHANGELOG.md`, `docs/`, `scripts/generate-agent-context.ts`, `.github/workflows/deploy.yml` (inactive reference pattern), and `AI_WORKFLOW_HANDOFF.md`.
- **No application source, `package.json`, or lockfile exists yet.** The stack (framework, bundler, test runner), entry points, and composition root are decisions for the scaffold task, not facts. Where this document names proposed domains/paths, they are conventions to confirm at scaffold time — not existing files.
- **Git:** branch `main`, no commits yet, no remote. The `-push`/`-release`/`-refactor` PR flow becomes operable once an initial history and remote exist (see `AI_WORKFLOW_HANDOFF.md` §8).

## Technology Stack

- **Target (to be defined at scaffold):** TypeScript strict, following the Lexinc reference pattern (Vue 3 + Vite + Pinia + Vitest is the reference, not a decision). Record the actual choice in this file, `AGENTS.md`, and `docs/ARCHITECTURE.md` in the scaffold PR.
- **Pinned runtime:** Node 20 in CI (`.github/workflows/deploy.yml`). Local host note: the adoption machine reports Node v24.5.0 / npm 11.5.1 — align the local runtime to Node 20, or deliberately change the pin in the scaffold PR, before relying on local validation.
- **Hosting (planned pattern):** GitHub Pages via `deploy.yml`, inactive until scaffold + remote + Pages are set up.

## Intended Application Architecture (proposed, pending scaffold)

```
Components (root app + src/components/) --> composition root / store (TBD at scaffold)
                                             --> Domain modules (ingestion, analysis, visualization, state)
                                             --> Shared services (config, parsing utils, etc.)
```

- **Composition root:** TBD at scaffold. It must stay thin — reactive state, initialization, and wiring only; domain logic lives in owning modules.
- **Proposed domain modules:** ingestion (history import/parsing), analysis (aggregation/statistics), visualization (charts/presentation), state (app state/persistence). Detail in `docs/MODULE_OWNERSHIP.md`.
- **Critical constraint (target):** Domain modules must NOT import the composition root/store. They receive state through context interfaces or props passed by the root. Components call the store/root directly.

## Module Ownership Principles

See `docs/MODULE_OWNERSHIP.md`. Summary:

| Area | Ownership | Coordination |
|---|---|---|
| Composition root / store (path TBD) | Integration owner only | Changes require integration owner |
| Root app component (path TBD) | Frontend owner | Keep root thin |
| Ingestion / analysis modules (paths TBD) | Domain-logic owner | Coordinate input-format contract changes |
| Visualization components (paths TBD) | Frontend owner | Panels independently assignable once store API is stable |
| `package.json` / tooling config | Integration owner | Coordinate version/dependency changes |

No contention history exists yet (no commits). Hotspot discipline still applies prospectively: assign shared files to a single owner.

## Multi-Agent Development Conventions

- **Branch from `main`**, open a PR for each completed change, run typecheck, lint, tests, and production build, then squash-merge via PR. Never push directly to `main`.
- **Assess `README.md` and `CHANGELOG.md`** for every PR (`-push`/`-release`/`-refactor`): add meaningful entries under `## Unreleased` (Added/Changed/Fixed); update both when the change affects setup, features, usage, or user-facing behavior.
- **Change the package version only for an approved release** (`-release`).
- **One feature branch per task.** Separate worktrees for genuinely parallel agents.
- **Privacy:** never commit real watch-history exports, screenshots containing them, or tokens/secrets. Tests use small synthetic fixtures only.
- Use the pinned runtime (Node 20 in CI) for validation.
- `/compact` is Kilo Code's built-in compaction feature — do not modify, replace, or recreate it.

## Domain Map (proposed)

| Domain | Responsibility | Context doc |
|---|---|---|
| Ingestion | Importing/parsing the user's history export into a normalized in-memory model | `docs/agent-context/ingestion.md` |
| Analysis | Aggregation/statistics over parsed history (pure functions) | `docs/agent-context/analysis.md` |
| Visualization / frontend | Charts, timelines, and presentation components | `docs/agent-context/visualization.md` |
| State | App state, composition root wiring, persistence (if any) | `docs/agent-context/state.md` |

## Testing and Validation Commands

Defined by the scaffold task; intended set (per `AI_WORKFLOW_HANDOFF.md` §4 and Lexinc pattern): `npm run dev`, `npm run build` (typecheck + production build), `npm run typecheck`, `npm run lint` (0 errors), `npm test`, `npm run format`. None run until `package.json` exists.

## Links to Relevant Documentation

- `docs/ARCHITECTURE.md` — Intended architecture, dependency direction, composition-root responsibilities (proposed until scaffold)
- `docs/MODULE_OWNERSHIP.md` — Ownership boundaries and parallel work units (proposed domains)
- `docs/MULTI_AGENT_READINESS.md` — Parallel-development procedures and shared-file coordination
- `docs/CODEBASE_MAP.md` — Navigational map of what currently exists
- `docs/agent-context/` — Domain-specific context documents (ingestion, analysis, visualization, state)
- `docs/generated/` — Auto-generated indexes (currently empty of source files; regenerate after scaffold)
- `docs/AGENT_BOOTSTRAP.md` — Reusable prompt for new model takeover
- `docs/AGENT_HANDOFF.md` — Handoff reference template
- `docs/NEXT_AGENT_HANDOFF.md` — Handoff prompt for the next agent
- `AI_WORKFLOW_HANDOFF.md` — Portable workflow pack, completed for this project (§§2, 4, 5, 6)

## Progressive Context-Loading Instructions

Do not read every documentation file at session start. Run the fixed initialization sequence in `AI_WORKFLOW_HANDOFF.md` §2:

1. `git status` / `git branch --show-current` (preserve unrelated work; stage only intended files)
2. Read `AGENTS.md`, then `CONTRIBUTING.md`
3. Read `docs/AI_CONTEXT.md` (this file)
4. Read `docs/AGENT_HANDOFF.md` and `docs/NEXT_AGENT_HANDOFF.md` if present
5. Consult `docs/CODEBASE_MAP.md` and `docs/generated/*` indexes to locate files
6. Identify the owning domain from `docs/MODULE_OWNERSHIP.md`
7. Read `docs/agent-context/<domain>.md` for the relevant domain only
8. Inspect relevant source files, tests, dependencies, and callers
9. Report back: branch, owning domain, completed/remaining work, readiness. Wait for the user's task before implementing.
