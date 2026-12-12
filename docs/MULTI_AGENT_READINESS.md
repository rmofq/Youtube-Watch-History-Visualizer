# MULTI_AGENT_READINESS.md

## Current readiness assessment

This repository is at the **starting line** for multi-agent work: the governance layer (ownership boundaries, shared-file rules, PR flow) is adopted, but there is no application code, no git history, and no remote yet. Parallel development becomes practical only after the scaffold task establishes real modules with the boundaries in `docs/MODULE_OWNERSHIP.md` and `docs/ARCHITECTURE.md`.

Readiness, once scaffolded, is expected to be strongest for:

- Analysis functions (pure, independently testable with synthetic fixtures).
- Ingestion/parser work (once the input format is confirmed).
- Separate visualization components (once analysis/store APIs are stable).

Readiness is lower for:

- Changes to shared contracts: the composition-root/store API, the ingestion output model, and any persistence shape.
- Changes requiring new wiring in the composition root.
- Broad refactors of module boundaries.

With no history, no simultaneous-edit or conflict rate can be calculated; treat all readiness claims as architectural estimates until measured by future parallel work.

## Shared-file hotspots (prospective)

Name concrete files at scaffold time (in `docs/MODULE_OWNERSHIP.md`). Until then, these categories are single-owner:

| File category | Why it is a hotspot | Coordination requirement |
|---|---|---|
| Composition root / store module | Owns state, initialization, wiring | Integration owner only |
| Root app component | Root layout and lifecycle | Frontend owner; keep root thin |
| Ingestion output model | Contract consumed by analysis, visualization, tests | Domain-logic owner; coordinate changes |
| `package.json` / tooling config | Dependencies and validation commands | Integration owner |

## Recommended agent task boundaries

| Task | Preferred ownership |
|---|---|
| New/changed history parsing | Ingestion module + parser tests |
| New aggregation/statistic | Analysis module + analysis tests |
| Chart/timeline component | Relevant visualization component |
| Root/state wiring | Composition root (integration owner) |
| Tooling/workflow change | Governance/tooling files (integration owner) |

These are examples for the proposed domains. Verify current module boundaries before assigning work.

## Integration procedures

1. Inspect `AGENTS.md`, `docs/ARCHITECTURE.md`, and `docs/MODULE_OWNERSHIP.md`.
2. Provide the feature implementation plan required by `AGENTS.md` (responsibility, owning module, files to create/modify, shared dependencies, overlap risks, testing requirements).
3. Implement changes in the owning module.
4. If a shared contract or bottleneck must change, coordinate before editing.
5. Add or update meaningful tests (synthetic fixtures only — never real watch-history data).
6. Run typecheck, lint, tests, and production build as applicable (commands defined at scaffold).
7. Integration owner reviews and merges branch changes via PR.

## Shared-file coordination requirements

For the composition root, root app component, ingestion output model, and tooling configuration, agents must:

1. Identify affected consumers.
2. Determine whether changes can remain within an owning domain module.
3. Check for overlapping agent work.
4. Explain why a shared-file modification is necessary.
5. Coordinate integration when multiple domains are affected.

## Git worktree or branch recommendations

- Use one feature branch per task; branch from `main`, never push to `main` directly.
- Use separate Git worktrees for genuinely parallel agents.
- Do not assign the same shared file to multiple agents simultaneously.
- Keep changes scoped to the owning module and its tests.
- Merge frequently to detect contract drift early.
- Let the integration owner perform final validation and merge.

## Testing and integration requirements

- Domain-logic changes should include focused module tests with small synthetic history fixtures.
- Cross-domain flows (ingestion → analysis → visualization) should be covered by integration tests.
- Public store/root API changes require updates to all component and test callers.
- Run typecheck, lint, tests, and build before declaring completion.

## Criteria for evaluating future parallel-development readiness

- Number of independently executable task types.
- Reduction in edits to shared files over future history.
- Observed merge-conflict and integration-failure rates.
- Stability of shared contracts.
- Test coverage for changed domains.
- Absence of circular imports.
- Ability to assign visualization components independently.

Historical commit frequency and co-change are correlations, not proof of simultaneous editing. Branch refs do not establish concurrent editing. Treat readiness as an engineering estimate until measured by future parallel work.
