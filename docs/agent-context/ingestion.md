# ingestion.md — Ingestion Domain (proposed)

## Status

Proposed domain. No ingestion code exists yet; paths below are conventions for the scaffold task to confirm. The history input format is **to be confirmed in the first implementation task**.

## Responsibility

Importing and parsing the user's YouTube history export into a normalized in-memory model, with validation of malformed input. Pure parsing/transformation: no presentation, no aggregation, no persistence of real user data in the repository.

## Important Files and Entry Points

| File | Role |
|---|---|
| (TBD at scaffold — ingestion module) | Parser entry point(s) and normalized output model |
| `docs/agent-context/ingestion.md` | This document |

## Dependencies and Imports (target)

- May import shared parsing/utility services defined at scaffold time.
- Must NOT import the composition root/store or UI components.
- Receives raw input (file contents) from the caller; performs no direct filesystem/network access beyond what the scaffold explicitly designs.

## Public Interfaces and Contracts (target)

- Input: raw history export contents (format TBD) plus explicit options if needed.
- Output: a normalized, documented model consumed by analysis and state. Once named, this output model is a **shared contract**: changing it requires coordination (see `docs/MODULE_OWNERSHIP.md`).
- Malformed/partial input behavior (error vs. skip-with-warning) must be explicit and tested.

## Consumers

- State/composition root (wiring input → normalized model).
- Analysis (aggregation over the normalized model).
- Tests (parser regression with synthetic fixtures).

## Shared Files and Contention

The normalized output model is a shared contract. The integration owner coordinates changes to it; do not change it unilaterally from analysis or visualization work.

## Common Pitfalls

- **Privacy first:** never commit real watch-history exports. Tests use small synthetic fixtures that mimic the format without containing real personal data.
- Do not couple the parser to a UI file-picker or to storage; keep it a pure boundary that callers feed.
- Do not assume the export format beyond what the first task confirms; isolate format specifics so a format change stays inside this domain.

## Relevant Tests

None yet. Scaffold requirement: parser tests with synthetic fixtures covering well-formed input, empty input, and malformed/partial input.
