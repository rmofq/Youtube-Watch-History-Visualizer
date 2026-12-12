# visualization.md — Visualization / Frontend Domain (proposed)

## Status

Proposed domain. No components exist yet; paths below are conventions for the scaffold task to confirm (framework/component style follows the scaffold decision).

## Responsibility

Charts, timelines, and presentation components that render analysis results, plus layout, styling, input handling, and local UI state. No parsing, aggregation, or business rules live here.

## Important Files and Entry Points

| File | Role |
|---|---|
| (TBD at scaffold — root app component) | Root layout; coordinates visualization components |
| (TBD at scaffold — `src/components/` or equivalent) | Visualization components |
| `docs/agent-context/visualization.md` | This document |

## Dependencies and Imports (target)

- Components call the composition root/store directly for state and analysis results.
- Components do NOT import ingestion/analysis internals directly; they consume root/store-exposed APIs and analysis outputs.
- Styling follows whatever the scaffold establishes; keep presentation separate from business logic.

## Public Interfaces and Contracts (target)

- Component props/emits (framework-specific; named at scaffold).
- The store/root API surface components rely on — changing it requires updating all component callers and tests.

## Consumers

- The root app component.
- End users (rendered output).

## Shared Files and Contention

The root app component is a high-contention integration point once it exists: frontend owner, keep it thin. Individual visualization components are independently assignable once the store/analysis APIs are stable.

## Common Pitfalls

- Do not put aggregation/parsing logic in components to "just render it" — that is untestable duplication; add a proper analysis function instead.
- Do not commit screenshots containing real watch-history data.
- Transient UI (toasts/modals, if the scaffold adds any) must not cover the primary visualization surface.

## Relevant Tests

None yet. Scaffold requirement: component/integration tests for rendering paths that do not need a browser harness, plus manual dev-server verification recorded in the PR.
