# state.md — State / Composition Root Domain (proposed)

## Status

Proposed domain. No store/composition root exists yet; the concrete module (framework store, plain module, or equivalent) is a scaffold decision. This is the **owning-domain doc for workflow/tooling and integration tasks** until the scaffold names real state files — the adoption sequencing task itself was owned here.

## Responsibility

The composition root owns reactive app state, initialization, and wiring of the ingestion, analysis, and visualization domains. It is an integration boundary/facade: it does NOT contain parsing, aggregation, or presentation rules itself. Persistence, if the scaffold introduces any, is owned behind this boundary and designed under the privacy rule in `AGENTS.md` (real history data is personal data; never committed).

## Important Files and Entry Points

| File | Role |
|---|---|
| (TBD at scaffold — composition root/store) | State, initialization, domain wiring, public API |
| `docs/agent-context/state.md` | This document |
| `docs/agent-context/ingestion.md`, `analysis.md`, `visualization.md` | Domain modules wired by the root |

## Dependencies and Imports (target)

- Imports domain modules and shared services; constructs the context/props passed to them.
- Domain modules must NOT import this root module. They receive state through context interfaces or props.
- Components call the root/store directly.

## Public Interfaces and Contracts (target)

- The root's public API (state + actions exposed to components/tests) is a shared contract: renaming/removing entries requires updating all callers and tests.
- Initialization sequence (e.g. how imported history enters state) must be documented here once implemented.

## Consumers

- Root app component and visualization components.
- Tests (public API regression).

## Shared Files and Contention

The composition root is the highest-contention file category in this design: **integration owner only**. New domain logic belongs in its owning module, with only necessary wiring exposed here. See `AGENTS.md` shared-file coordination rules.

## Common Pitfalls

- Do not grow the root into a dumping ground for parsing/aggregation/presentation logic.
- Do not let domain modules import the root to reach state (circular-import and coupling risk) — pass context/props instead.
- Persistence (if any) must never write real user history into the repository; local-only storage design is a scaffold decision to record here, with migration implications if the shape changes.

## Relevant Tests

None yet. Scaffold requirement: root/integration tests covering initialization and wiring (ingestion → analysis → visualization data flow) with synthetic fixtures.
