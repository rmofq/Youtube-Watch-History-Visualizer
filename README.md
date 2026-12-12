# Youtube Watch History Visualizer

A tool to visualize your own YouTube watch history.

## Status

Greenfield — the workflow/governance layer is in place (`AGENTS.md`, `CONTRIBUTING.md`, `docs/`, `AI_WORKFLOW_HANDOFF.md`), but the application itself has not been scaffolded yet. There is no `package.json`, dev server, or build to run. The first implementation task will choose the stack, input format (e.g. a YouTube history export), and feature scope, and update this file in the same PR.

## Planned setup (once scaffolded)

Following the reference project's validation set (see `CONTRIBUTING.md`):

1. Clone the repo.
2. `npm ci` (installs from the lockfile; Node 20 is the pinned CI runtime)
3. `npm run dev` — dev server
4. `npm run build` — typecheck + production build

## Scripts (planned)

| Script | Description |
|---|---|
| dev | Start dev server |
| build | Typecheck + production build |
| typecheck | Typecheck, must pass clean |
| lint | Lint, 0 errors required |
| test | Run test suite |
| format | Formatter |

## Privacy

Your watch history is personal data. Never commit real history exports or screenshots containing them; tests use small synthetic fixtures only.

## Workflow

This project uses the `-push` / `-release` / `-refactor` flow defined in `AI_WORKFLOW_HANDOFF.md` §3: branch from `main` → PR → validation → squash-merge, with a `README.md` + `CHANGELOG.md` assessment on every PR. See `CONTRIBUTING.md`.

## License

No license defined yet.
