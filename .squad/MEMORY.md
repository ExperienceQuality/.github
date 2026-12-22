# Squad Memory

This file holds canonical, human-readable knowledge for the repository. Update it during memory maintenance when durable conventions, architecture, or decisions are discovered.

## Repository map

- Reusable GitHub Actions under `.github/workflows/` (`node-*`, `python-*`).
- Caller docs and contracts in `README.md`; org process in `SDLC.md` and `DEFINITION_OF_DONE.md`.
- Workflow starter templates in `workflow-templates/`.

## Conventions

- Hub-stage comment must stay on the first lines of each workflow file.
- Validate workflow edits with `docker run --rm -v "$PWD:/repo" -w /repo rhysd/actionlint:latest -color`.
- Immutable release tags `vN.x.y`; moving major `vN` needs maintainer approval.

## Architecture

- Org hub repo: consumers call workflows via `ExperienceQuality/.github/.github/workflows/<name>.yml@v2`.
- Node contract: root lockfile, `ci:build` / `ci:test` / `ci:publish` in `working-directory`.
- Python contract: root `uv.lock`, `ci-build` / `ci-test` / `ci-publish` via `uv run --frozen`.

## Testing strategy

- actionlint on workflow YAML.
- Consumer repos pin branch SHA or tag to validate hub changes before moving `vN`.

## Lessons

*Summarize reusable lessons. Detailed structured records go in `.squad/memory/` as NDJSON.*