# CODEBASE_MAP.md — Navigational Map

This document helps an agent locate relevant files without exploring the entire repository. It does not document every implementation detail. Generated indexes live under `docs/generated/` and should be consulted for up-to-date import graphs and file listings once source exists.

## Status

Greenfield at adoption: the repository contains only the workflow/governance layer listed below. There is no application source, `package.json`, or lockfile yet. Update this map in the scaffold PR when real source paths exist.

## Repository Root

| Path | Responsibility |
|---|---|
| `AGENTS.md` | Agent workflow and coding standards |
| `CONTRIBUTING.md` | Contribution guidelines, `-push`/`-release`/`-refactor` flow, PR merge policy |
| `README.md` | Project overview and (planned) setup |
| `CHANGELOG.md` | Per-PR changelog entries (`## Unreleased` on top) |
| `AI_WORKFLOW_HANDOFF.md` | Portable agent workflow pack, completed for this project (§§2, 4, 5, 6) |
| `.gitignore` | Ignored paths; includes guards for local user-data files |

## Tooling References (inactive until scaffold)

| Path | Responsibility |
|---|---|
| `.github/workflows/deploy.yml` | GitHub Pages deploy pattern adopted from Lexinc; inactive until `package.json`/lockfile, a remote, and Pages exist. See `CONTRIBUTING.md` → Deployment |
| `scripts/generate-agent-context.ts` | Regenerates `docs/generated/*` indexes (needs the scaffold's `tsx`/`typescript` devDependencies to run) |

Not adopted: Lexinc's `vite.config.ts` playlist plugin, Tauri release workflow, and game-specific scripts — reference patterns only, to be justified by this project's needs at scaffold time (see `docs/ARCHITECTURE.md`).

## Intended Source Layout (proposed, pending scaffold)

| Path | Responsibility | Owning domain |
|---|---|---|
| `src/` (entry + root component, TBD) | Application bootstrap and root layout | State / frontend |
| `src/components/` (TBD) | Visualization components | Visualization / frontend |
| Ingestion module(s) (TBD) | History import/parsing | Ingestion |
| Analysis module(s) (TBD) | Aggregation/statistics | Analysis |
| Composition root / store (TBD) | State, initialization, wiring | State |

## Documentation Directory (`docs/`)

| File | Responsibility |
|---|---|
| `docs/AI_CONTEXT.md` | Primary project briefing for new AI agents |
| `docs/CODEBASE_MAP.md` | This file |
| `docs/ARCHITECTURE.md` | Intended architecture, dependency direction, composition-root responsibilities |
| `docs/MODULE_OWNERSHIP.md` | Proposed domain ownership and parallel work units |
| `docs/MULTI_AGENT_READINESS.md` | Parallel-development procedures and shared-file coordination |
| `docs/AGENT_HANDOFF.md` | Handoff reference template |
| `docs/NEXT_AGENT_HANDOFF.md` | Handoff prompt for the next agent |
| `docs/AGENT_BOOTSTRAP.md` | Reusable prompt for new model takeover |
| `docs/agent-context/` | Domain-specific context documents (ingestion, analysis, visualization, state) |
| `docs/generated/` | Auto-generated indexes (FILE_INDEX, IMPORT_GRAPH, MODULE_SUMMARY, ENTRY_POINTS) |

## Generated Directory (`docs/generated/`)

| File | Responsibility | Maintained by |
|---|---|---|
| `docs/generated/FILE_INDEX.md` | Source files with domain and responsibility | `scripts/generate-agent-context.ts` |
| `docs/generated/IMPORT_GRAPH.md` | Import relationships and cycle detection | `scripts/generate-agent-context.ts` |
| `docs/generated/MODULE_SUMMARY.md` | Module/directory structure summary | `scripts/generate-agent-context.ts` |
| `docs/generated/ENTRY_POINTS.md` | Application startup files and entry points | `scripts/generate-agent-context.ts` |

Currently these indexes record zero source files (no source exists). Regenerate after the scaffold PR: `npx tsx scripts/generate-agent-context.ts` (requires scaffold devDependencies).

## How to Use This Map

1. Identify your task's domain from the table above.
2. Read the owning module file directly (once it exists).
3. Consult `docs/agent-context/<domain>.md` for deeper context.
4. Check `docs/generated/` for import relationships and file listings.
5. Verify actual source code before making behavioral changes — maps are navigation aids, not replacements.
