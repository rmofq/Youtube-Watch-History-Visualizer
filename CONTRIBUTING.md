# Contributing to Youtube Watch History Visualizer

## Shared Workflow Source

The shared workflow is defined by `AI_WORKFLOW_HANDOFF.md` in this repository, adapted from the Lexinc project (`C:\Projects\Lexinc`, read-only reference). The marked PR merge-policy block below was copied from Lexinc's `CONTRIBUTING.md`; no sync script exists at `C:\Projects\Sync-Contributing.ps1` at adoption time, so this block is operative as written until such a script is provided. Do not hand-edit the marked block once a sync mechanism exists; project-specific validation and deployment details remain here.

## Workflow

- Read `AGENTS.md` and inspect the branch, working tree, and diff. Preserve existing work.
- Branch from `main`; do not push directly to it. Open a pull request for each completed change.
- Assess `README.md` and `CHANGELOG.md` for every PR. Add meaningful entries under `## Unreleased` and its existing `Added`, `Changed`, or `Fixed` subsections. Change the package version only for an approved release.
- Use Git Credential Manager or GitHub CLI authentication. Never store or expose tokens in files, command history, or remote URLs.
- Never commit real YouTube watch-history exports, screenshots containing them, or other personal data. Tests use small synthetic fixtures only.

## Push and Release

- `-push` — run the normal feature-branch and pull-request workflow; after required checks, review, and approvals, merge according to the PR merge policy. Does not build or publish release artifacts. Assess and update `README.md` and `CHANGELOG.md`.
- `-release` — run the normal push/pull-request/check/merge workflow first, including the approved version bump in the same PR; after merge, publish a GitHub Release with a tag matching the approved package version; the published-release workflow (to be defined for this project's platform at scaffold time) builds and attaches release artifacts. Assess and update `README.md` and `CHANGELOG.md`.
- `-refactor` — run the same push workflow (branch → PR → checks → merge to `main`); use for code audits, removing deprecated code, fixing performance issues, and other internal changes with no user-facing feature additions; assess and update `README.md` and add a meaningful `CHANGELOG.md` entry under `## Unreleased → Changed` or `Fixed`.

## Pull Request Merge Policy

<!-- BEGIN SHARED PR MERGE POLICY -->
- After review, local validation, and required approvals, request automatic squash merging with `gh pr merge <PR_NUMBER> --auto --squash`.
- If GitHub rejects auto-merge because the PR is already clean and there are no required status checks, verify the PR is open and mergeable, all required approvals are satisfied, no review changes are requested, and no available check is pending or failing. Then perform an immediate squash merge with `gh pr merge <PR_NUMBER> --squash` and verify the merge commit. Never bypass pending/failing checks, required reviews, or other branch protections.
- If auto-merge is disabled by repository settings or another requirement blocks merging, stop and report the blocker. Configure required checks only when deferred merging is desired and authorized.
- If GitHub CLI is unavailable, the immediate squash-merge REST fallback is `PUT https://api.github.com/repos/<OWNER>/<REPOSITORY>/pulls/<PR_NUMBER>/merge` with `Authorization: Bearer ${GITHUB_TOKEN}`, `Accept: application/vnd.github+json`, and JSON body `{"merge_method":"squash"}`. Obtain the token through the configured secure credential flow; never print or persist it.
- After any successful merge, follow step 10 to synchronize the local default branch and verify the resulting commit before reporting completion.
<!-- END SHARED PR MERGE POLICY -->

## Validation

Use the project's pinned runtime (Node 20 in CI, matching `.github/workflows/deploy.yml`). Once the scaffold task adds `package.json`, run from this project directory:

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

All must pass before any PR/merge: typecheck clean, lint 0 errors (pre-existing warnings tolerated), tests all passing, production build succeeding. These commands do not run until `package.json` and a lockfile exist; update this section in the scaffold PR.

## Deployment

`.github/workflows/deploy.yml` is adopted from the Lexinc reference pattern (push-to-`main` deploy plus `workflow_dispatch` for manual redeploy recovery). It is **inactive** until the scaffold task adds `package.json`/lockfile with a `build:pages` script, a Git remote exists, and GitHub Pages is enabled. At that time:

- Set `VITE_BASE` to the exact-case repository subpath (static-hosting paths may be case-sensitive; a wrong-case base 404s all assets). The reference pattern uses a case-sensitive subpath such as `/Lexinc/`; this project's value must be confirmed from its actual remote repository name — do not guess it.
- Keep `package-lock.json` in sync with `package.json` (`npm ci` requires an exact match).
- A PR merge to `main` triggers deployment; the deploy workflow does not run on pull requests, so validate the build before enabling auto-merge.

No published-release artifact workflow exists yet; defining one is part of the scaffold/platform decision (see `-release` above).

## Pages Deployment Troubleshooting

Following the Lexinc reference pattern, expect these failure modes once the workflow is active:

- If the deploy step reports "No artifacts named 'github-pages' were found", the build did not produce `dist/` — check that `npm ci` succeeded (lockfile in sync) and that `build:pages` produced `dist/`.
- Set `VITE_BASE` via the step `env:` in `deploy.yml`, not inline shell syntax that differs between Windows and the Linux runner.
- If a deploy fails transiently with "0 artifacts" or a duplicate-artifact error, start a **fresh** run (manual `workflow_dispatch` or a new merge) rather than re-running the same run, which accumulates artifacts.
- After deploying, verify the exact referenced asset URLs (e.g. `curl.exe -I` on PowerShell; plain `curl` may alias to `Invoke-WebRequest`).
