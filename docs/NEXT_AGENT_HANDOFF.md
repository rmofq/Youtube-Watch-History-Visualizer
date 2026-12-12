# NEXT_AGENT_HANDOFF.md — Handoff Prompt for the Next Agent

Copy the entire block below (between the markers) into a new session when a new model/agent takes over Youtube Watch History Visualizer. It reflects the actual state at adoption — not an imagined future state.

---

## NEXT-AGENT HANDOFF PROMPT (copy from here)

```
You are continuing work on Youtube Watch History Visualizer (stack TBD — see below).

Start by checking git status and the current branch. Preserve unrelated working-tree changes.
Follow AGENTS.md and CONTRIBUTING.md; treat design notes as flexible when my request changes the design.
Use the pinned runtime for validation (Node 20 in CI per .github/workflows/deploy.yml;
the adoption host reported Node v24.5.0 / npm 11.5.1 — align local runtime or update the
pin deliberately in the scaffold PR before trusting local validation).

## Current state (at adoption)

- Greenfield: only the workflow/governance layer exists (AGENTS.md, CONTRIBUTING.md,
  README.md, CHANGELOG.md, docs/, AI_WORKFLOW_HANDOFF.md, scripts/generate-agent-context.ts,
  an inactive .github/workflows/deploy.yml reference pattern, .gitignore).
- No application source, package.json, or lockfile yet. Stack, entry points, and the
  composition root are decisions for the first implementation (scaffold) task — do not
  assume Vue/Vite/etc. until that task decides and documents them.
- Git: branch main, no commits yet, no remote. Confirm git status/branch yourself;
  the first-commit/remote setup is outstanding (see AI_WORKFLOW_HANDOFF.md §8).

## Fixed initialization sequence (do not improvise)

1. Run `git status` and `git branch --show-current`. Preserve existing staged/unstaged/
   untracked work. Stage only files intended for the current task.
2. Read AGENTS.md.
3. Read CONTRIBUTING.md.
4. Read docs/AI_CONTEXT.md (compact briefing).
5. Read docs/AGENT_HANDOFF.md and this file (docs/NEXT_AGENT_HANDOFF.md) if present.
6. Consult docs/CODEBASE_MAP.md and docs/generated/* indexes to locate files.
   Do NOT read every Markdown file or source file indiscriminately.
7. Identify the owning domain from docs/MODULE_OWNERSHIP.md.
8. Read docs/agent-context/<domain>.md for the relevant domain only
   (ingestion, analysis, visualization, state).
9. Inspect the relevant source files, tests, dependencies, and callers.
10. Report back: branch, owning domain, completed/remaining work, and readiness
    to proceed. Wait for the user's task before implementing.

## Hard rules

- Never commit or push directly to main. Branch → PR → validation → squash-merge via PR.
  Use `gh` for PRs/releases.
- Commands are `-push`, `-release`, `-refactor` (AI_WORKFLOW_HANDOFF.md §3). Every PR
  requires a README.md + CHANGELOG.md assessment and a meaningful CHANGELOG.md entry
  under ## Unreleased.
- Keep the composition root thin; feature logic belongs in its owning module.
  No circular imports. Domain modules must not import the composition root/store.
- TypeScript strict, no `any`. No comments unless explicitly requested.
- Privacy: never commit real YouTube watch-history exports, screenshots containing
  them, or tokens/secrets. Tests use small synthetic fixtures only.
- Host shell is Windows PowerShell 5.1: no `&&` chaining; plain `curl` may alias to
  Invoke-WebRequest — use `curl.exe` where real curl semantics are needed.

## Validation (once scaffolded)

npm run typecheck | npm run lint (0 errors) | npm test | npm run build — all must pass
before any PR/merge. These do not run until package.json exists.

## What was actually done at adoption

Adopted the Lexinc workflow/governance layer (adapted, not copied verbatim where
Lexinc-specific): AGENTS.md, CONTRIBUTING.md (shared merge-policy block copied;
no Sync-Contributing.ps1 exists at C:\Projects at adoption time), README.md,
CHANGELOG.md, docs/AI_CONTEXT.md, docs/AGENT_HANDOFF.md (template),
docs/NEXT_AGENT_HANDOFF.md (this file), docs/AGENT_BOOTSTRAP.md,
docs/ARCHITECTURE.md, docs/MODULE_OWNERSHIP.md, docs/CODEBASE_MAP.md,
docs/MULTI_AGENT_READINESS.md, docs/agent-context/{ingestion,analysis,
visualization,state}.md, docs/generated/* (zero-source initial indexes),
scripts/generate-agent-context.ts (domain hints adapted; regenerate after scaffold),
.github/workflows/deploy.yml (reference pattern, inactive), .gitignore,
and AI_WORKFLOW_HANDOFF.md with §§2/4/5/6 completed for this project.
Lexinc was read/copy-sourced only; nothing under C:\Projects\Lexinc was modified.

## Remaining work

1. User's first task (expected: scaffold decision — stack, history input format,
   feature scope; then package.json/lockfile, entry point, composition root).
2. First commit + remote setup so the branch→PR flow can operate (none exist yet).
3. Align local Node runtime with the Node 20 CI pin (or update the pin at scaffold).
4. Regenerate docs/generated/* after source exists (npx tsx scripts/generate-agent-context.ts).
5. Activate deploy.yml only when scaffold + remote + Pages exist; set VITE_BASE to the
   exact-case repo subpath from the real remote name — do not guess it.
```

---

## End of handoff prompt

---

### How this differs from the Lexinc handoff

Lexinc's `NEXT_AGENT_HANDOFF.md` describes a mature app with tests and releases. This project's version describes a greenfield repo: progressive context loading and the same hard rules, but the honest current state is "governance adopted, application not yet scaffolded." Update this file in the scaffold PR so it stops describing a hypothetical.
