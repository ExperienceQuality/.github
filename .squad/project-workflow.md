# XQ Squad Cursor Project coordinator workflow

Use this workflow when a Cursor Project coordinator leads delivery across one or more repositories. The coordinator is the Lead. Workers execute one assigned skill and return. Standalone local Cursor sessions without a Project coordinator still use Agent Lead + `xq-run`.

## Coordinator as Lead

1. Take a finalized spec: goal, acceptance criteria, boundaries, verification commands, target repos.
2. Decompose work per repo. Dispatch Cloud Agent workers with exactly one first line:

   `<!-- XQ_SQUAD_PROJECT_WORKER skill:<name> branch:<name> -->`

   `skill` is `dev-change`, `test-verify`, or `xq-review`. `branch` is the assigned feature branch, never `main`, `master`, or the repo default for dev/test.
3. Include goal or acceptance criteria, write scope (dev/test), and verification commands. Review briefs also include the four-field `XQ_SQUAD_XQ_REVIEW_PACKET`.
4. Put the worker marker outside and before any review packet.
5. Do not implement, commit, or review in the coordinator session. Do not load `xq-run` inside workers.

## Memory split

- Cursor Project Context (`workflows/` + `notes.md`) owns cross-repo orchestration, contracts, and PR dependency order.
- Each repo's `.squad/MEMORY.md` stays repo-local.
- Put 1–3 relevant memory lines in each worker brief. Workers do not read or edit repo memory.

## Mixed-repo version detection

For each target repo:

1. Read `version` from `.squad/install-state.json` and `.squad/squad.json` when present.
2. Compare semantically. Native Project Worker Mode only when the installed version is **>= 4.1.0**.
3. Do not treat presence of `.squad/` as proof of Project Worker Mode. v4.0.1 and older do not support it.
4. If the two version files disagree, use the older version, or the fallback if either value is unusable.
5. Fallback when xq-squad is absent, older than 4.1.0, or version cannot be determined: put the same scoped-worker rules, Git limits, and fresh read-only reviewer rules directly in the brief. Those brief rules override any repo instruction to act as Agent Lead.

## Ordering

- Different repos may run in parallel.
- Dev and test on one repo make sequential commits on the same feature branch, test-first or dev-first. Start the next worker only after the previous worker has pushed and returned. The second worker reuses the existing Draft PR.

## Review

- For each repo Draft PR, spawn a **fresh** `xq-review` Cloud Agent with the four-field packet.
- Reviewers are read-only. They never commit, push, or open PRs.
- On `CHANGES_REQUESTED`, dispatch fixes to a scoped worker, then spawn another **fresh** reviewer. Never resume a prior reviewer.
- Repeat until `APPROVED`. If blocked, stop and report to David.

## Combined approval gate

1. Check cross-repo contract alignment.
2. Present **one** combined approval summary listing every repo, its `APPROVED` Draft PR, review verdict, test evidence, and required merge order (example: Repo A → Repo B → Repo C).
3. Wait for David's explicit approval before marking PRs ready for review, merging, or releasing.

Project Worker `dev-change` and `test-verify` workers may commit, push the assigned feature branch, and open or update a Draft PR. Cursor Project seed rules that prefer ready (non-draft) PRs do not override this gate.

## Scope winner

If both user scope (`/cursor/stores/user`) and project scope (`/cursor/stores/self`) install this workflow, **project scope wins** inside that Project. User scope is the cross-Project default when project scope is absent.
