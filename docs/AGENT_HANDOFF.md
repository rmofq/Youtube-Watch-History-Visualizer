# AGENT_HANDOFF.md — Handoff Reference Template

This document is a reference template for preparing task handoffs between Kilo Code agent sessions (including Auto/Free model switches). It is compatible with Kilo Code's built-in `/compact` feature — `/compact` remains the mechanism for transferring active task context; this document provides the structured reference format for handoffs. Do not modify, replace, or recreate `/compact`.

Copy this template into `docs/AGENT_HANDOFF.md` (or a session-specific handoff file) when handing off a task. Fill in each section; mark sections "none" or "not applicable" when empty.

---

## 1. Objective

What the current task is intended to accomplish.

```
<one sentence objective>
```

## 2. Current State

What has already been completed (files changed, behavior implemented, validation passed).

```
<bullet list of completed items>
```

## 3. Remaining Tasks

Ordered list of unfinished work.

```
1. <next action>
2. <following action>
...
```

## 4. Relevant Architecture

- Owning domain: `<domain name>` → `docs/agent-context/<domain>.md`
- Important modules: `<file paths>`
- Dependencies: `<file paths>`
- Consumers: `<file paths>`
- Integration risks: `<description>`

## 5. Files Modified

For each file:
- **Path**: `<file path>`
- **Changes**: `<what was changed>`
- **Status**: `<done / in-progress / not-started>`

```
- Path: <owning-module path>
  Changes: <description>
  Status: done
```

## 6. Technical Decisions

Important decisions and reasoning.

```
- <decision>: <reasoning>
```

## 7. Validation

Include actual results, not assumptions.

| Check | Command | Result | Notes |
|---|---|---|---|
| Typecheck | `npm run typecheck` | pass/fail | |
| Lint | `npm run lint` | pass/fail | |
| Tests | `npm test` | pass/fail | not applicable until scaffold |
| Build | `npm run build` | pass/fail | |

## 8. Known Issues

Unresolved bugs, risks, and incomplete implementations.

```
- <issue>: <impact and workaround>
```

## 9. Git State

- Branch: `<branch name>`
- Uncommitted changes: `<list files or "none">`
- Relevant commits: `<commit hashes and messages>`

## 10. Next Agent Instructions

- Exact next action: `<specific, actionable next step>`
- Files that must be inspected (Must inspect):
  - `<file path>` — `<why>`
- Files that are reference-only:
  - `<file path>` — `<why>`
- Files to investigate conditionally:
  - `<file path>` — `<condition>`
- Expected outcome: `<what success looks like>`

---

### Mandatory file classification

Agents must distinguish between:

**Must inspect** — Files requiring direct reading before implementation.

**Reference only** — Files providing supporting context that do not require immediate inspection.

**Conditional** — Files to investigate only if implementation reveals a dependency.

Do not make every referenced file mandatory reading.

---

### Handoff checklist

Before completing a handoff, confirm:

- [ ] Typecheck passes (`npm run typecheck`)
- [ ] Lint passes (`npm run lint`)
- [ ] Tests pass (`npm test`)
- [ ] Build passes (`npm run build`)
- [ ] `README.md` and `CHANGELOG.md` assessed for the PR (Added/Changed/Fixed)
- [ ] Unrelated working-tree changes preserved (not discarded)
- [ ] `/compact` used to transfer active context (built-in, not modified)
- [ ] Next action is specific and actionable
- [ ] File classifications (must inspect / reference only / conditional) are clear
