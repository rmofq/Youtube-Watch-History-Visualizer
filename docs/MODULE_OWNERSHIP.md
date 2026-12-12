# MODULE_OWNERSHIP.md

Logical ownership boundaries. Assign owners dynamically; do not hardcode permanent agent identities. Shared files require a single owner at a time and coordination before changes.

## Status

**Proposed ownership.** No application modules exist yet. The domains below are the intended boundaries (see `docs/ARCHITECTURE.md`); the scaffold task must replace "path TBD" entries with real files in the same PR that creates them.

## Ownership roles

- Integration owner: composition root, shared contracts, cross-domain wiring, documentation.
- Frontend owner: visualization components, layout, styling, and presentation behavior.
- Domain-logic owner: assigned ingestion or analysis module.
- QA owner: tests, regression coverage, and validation.
- Refactoring owner: module boundaries and facade thinning only when explicitly assigned.

## Proposed domains

| Domain | Responsibility | Key dependencies | Consumers | Ownership | Shared risk |
|---|---|---|---|---|---|
| Ingestion | Import/parse the user's history export (format TBD) into a normalized model; validation of malformed input | Shared parsing utilities (TBD) | State/root, analysis | Domain-logic owner | Medium (input-format contract) |
| Analysis | Aggregation/statistics over the normalized model; pure functions | Ingestion output model | Visualization, state/root, tests | Domain-logic owner | Medium |
| Visualization / frontend | Charts, timelines, components; layout/styling/input handling | State/root, analysis outputs | Root app component | Frontend owner | Medium |
| State / composition root | Reactive state, initialization, wiring of domain modules; persistence boundary if any | All domain modules | Components, tests | Integration owner only | High |

## Governance and tooling (existing files)

| Module | Responsibility | Ownership | Shared risk |
|---|---|---|---|
| `AGENTS.md`, `CONTRIBUTING.md`, `AI_WORKFLOW_HANDOFF.md` | Workflow/governance policy | Integration owner | High (policy source) |
| `README.md`, `CHANGELOG.md` | User-facing docs; assessed on every PR | Integration owner on workflow PRs; feature owner otherwise | Medium |
| `docs/*` | Briefing, architecture, ownership, maps, handoffs | Integration owner | Medium |
| `scripts/generate-agent-context.ts` | Regenerates `docs/generated/*` indexes | Integration owner | Low |
| `.github/workflows/deploy.yml` | Pages deploy reference pattern (inactive until scaffold) | Integration owner | Medium |

## Shared files (once they exist)

Name the concrete files here at scaffold time. Until then, these categories require single-owner coordination before modification:

- The composition root / store module
- The root app component
- Shared configuration and tuning constants
- `package.json` and other tooling configuration
- The ingestion input/output model (shared contract between ingestion, analysis, and tests)

## Parallel work units (target)

- Ingestion: parsing + parser tests (coordinate the normalized-model contract before analysis work consumes it).
- Analysis: aggregation functions + tests, independently assignable once the ingestion output model is stable.
- Visualization: components, independently assignable once analysis/store APIs are stable.
- State/root wiring: integration owner only.

## Notes

- Multiple agents should not independently modify the same shared file without coordination.
- Privacy is an ownership constraint: whoever owns ingestion/tests owns the rule that only small synthetic fixtures are committed — never real watch-history exports.
