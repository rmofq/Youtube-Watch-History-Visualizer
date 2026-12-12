# AGENT_BOOTSTRAP.md — Reusable New-Model Bootstrap Prompt

Copy this entire prompt into a new session when a new model/agent takes over an existing Youtube Watch History Visualizer task. It preserves all operational rules while using progressive context loading instead of reading every Markdown file.

---

## Bootstrap Prompt (copy from here)

```
Start by checking git status and the current branch. Preserve unrelated working-tree changes.
Follow AGENTS.md and CONTRIBUTING.md; treat design notes as flexible when my request changes the design.
Use the pinned runtime for validation (Node 20 in CI; align local runtime before trusting local results).

## Fixed initialization sequence (AI_WORKFLOW_HANDOFF.md §2)

Do NOT read every Markdown file in the repository root and docs/. Instead:

1. Run `git status` and `git branch --show-current`.
2. Read AGENTS.md.
3. Read CONTRIBUTING.md.
4. Read docs/AI_CONTEXT.md (compact briefing).
5. Read docs/AGENT_HANDOFF.md and docs/NEXT_AGENT_HANDOFF.md if present.
6. Consult docs/CODEBASE_MAP.md and docs/generated/* indexes to locate files.
7. Identify the owning domain from docs/MODULE_OWNERSHIP.md.
8. Read docs/agent-context/<domain>.md for the relevant domain only
   (ingestion, analysis, visualization, state).
9. Inspect relevant source files, tests, dependencies, and callers.
10. Report back: branch, owning domain, completed/remaining work, readiness.
    Wait for the user's task before implementing.

## Operational rules

### Git workflow (-push / -release / -refactor)
- Branch from main; never commit or push directly to main.
- Open a PR for each completed change; validate (typecheck, lint, tests, build);
  squash-merge via PR (`gh`).
- `-release` additionally bumps the version (approved releases only) and publishes a
  GitHub Release whose tag matches the package version.

### Changelog / README
- Every PR requires a README.md + CHANGELOG.md assessment and a meaningful
  CHANGELOG.md entry under ## Unreleased (Added/Changed/Fixed).
- Change the package version only for an approved release.

### Architecture
- Keep the composition root thin; feature logic belongs in its owning module.
- No circular imports. Domain modules must not import the composition root/store.
- UI/presentation stays separate from ingestion/analysis business logic.

### Privacy
- Never commit real YouTube watch-history exports, screenshots containing them,
  or tokens/secrets. Tests use small synthetic fixtures only.

### Validation environment
- Pinned runtime: Node 20 in CI. Commands (once scaffolded): typecheck, lint
  (0 errors), tests, production build — all must pass before any PR/merge.

### Design flexibility
- Treat design notes as flexible when my explicit request changes the design.
- Do not let older design documentation override a newer explicit user requirement.

### /compact
- /compact is built into Kilo Code. Do not modify, replace, intercept, or recreate it.
- Use /compact to transfer active task context before a handoff.

## After loading context

Report back:
1. The current branch and Git status.
2. The task's owning domain and relevant files.
3. The completed and remaining work (per docs/AGENT_HANDOFF.md / NEXT_AGENT_HANDOFF.md if present).
4. Whether you are ready to proceed, or what additional context you need.
```

---

## How to use

1. Copy the prompt block above (between the `## Bootstrap Prompt` markers).
2. Paste it into a new session as the first message when a new model/agent takes over.
3. The new agent will load context progressively and report back before proceeding.

## Related documents

- `docs/AI_CONTEXT.md` — high-level project briefing (read by the bootstrap)
- `docs/CODEBASE_MAP.md` — navigational map of the repository
- `docs/generated/` — auto-generated indexes (FILE_INDEX, IMPORT_GRAPH, MODULE_SUMMARY, ENTRY_POINTS)
- `docs/AGENT_HANDOFF.md` — handoff reference template
- `docs/MODULE_OWNERSHIP.md` — ownership boundaries
- `AGENTS.md` — agent workflow and coding standards
- `CONTRIBUTING.md` — contribution guidelines, `-push`/`-release`/`-refactor` flow
- `AI_WORKFLOW_HANDOFF.md` — portable workflow pack (§2 is the canonical initialization sequence)
