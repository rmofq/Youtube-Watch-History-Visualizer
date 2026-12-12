# analysis.md — Analysis Domain (proposed)

## Status

Proposed domain. No analysis code exists yet; paths below are conventions for the scaffold task to confirm. Exact statistics/features are **to be confirmed in the first implementation task**.

## Responsibility

Aggregation and statistics over the normalized history model produced by ingestion. Pure functions with identifiable inputs/outputs: no parsing of raw exports, no presentation, no direct store access.

## Important Files and Entry Points

| File | Role |
|---|---|
| (TBD at scaffold — analysis module) | Aggregation/statistic functions |
| `docs/agent-context/analysis.md` | This document |

## Dependencies and Imports (target)

- Depends on the ingestion **output model** (shared contract) — import the model/types, never the raw-format parser internals.
- Must NOT import the composition root/store or UI components.
- Receives the normalized model (or slices of it) through parameters/context passed by the root.

## Public Interfaces and Contracts (target)

- Each statistic is a pure function: normalized model (or a defined slice) in, documented result out.
- Function/result names become the API consumed by visualization; changes require updating all callers and tests.

## Consumers

- Visualization components (via the composition root/store).
- Tests (statistic regression with synthetic fixtures).

## Shared Files and Contention

Analysis outputs consumed by visualization are a shared contract once named. Coordinate signature/result-shape changes with the frontend owner.

## Common Pitfalls

- **Privacy:** tests use small synthetic fixtures only — never real watch-history data.
- Keep aggregation deterministic and side-effect free so results are testable without the UI or store.
- Do not re-parse raw exports here; if a needed field is missing, that is an ingestion-contract change to coordinate, not a workaround.

## Relevant Tests

None yet. Scaffold requirement: per-statistic tests with synthetic fixtures, including empty-history edge cases.
