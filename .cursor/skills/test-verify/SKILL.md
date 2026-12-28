---
name: test-verify
description: Default test playbook — run verification commands and add minimal tests for acceptance criteria.
---

Use when the Lead assigns a **test** task and names `test-verify` (or no specialized `test-*` playbook).

## Steps

1. Confirm acceptance criteria and verification commands from the Lead brief.
2. Run the listed commands; capture observed output (pass/fail/skip only — never invent results).
3. If acceptance needs new coverage, add the smallest test that proves the criteria.
4. Re-run relevant commands after test additions.
5. Return the test subagent reply format; include **Gotchas** (flaky tests, env deps, long runs).

## Constraints

- Prefer test-only edits unless the Lead or coordinator explicitly allowed production code for testability.
- No commit, push, or PR.
- Do not edit `.squad/MEMORY.md`.

## Standalone Local Mode

When the brief has no `XQ_SQUAD_PROJECT_WORKER` marker: work in the local worktree assigned by the Lead; no commit, push, or PR; do not edit `.squad/MEMORY.md`; return the existing subagent reply format.

## Project Worker Mode

Use only when the coordinator brief contains a valid `XQ_SQUAD_PROJECT_WORKER` marker naming this skill.

1. Work directly on the assigned feature branch in the Cloud Agent VM. Do not load `xq-run`, run `worktree.mjs` or `cleanup.mjs`, or spawn subagents.
2. Follow the coordinator brief only. Do not read or edit `.squad/MEMORY.md` directly; use only the memory excerpts the coordinator supplies.
3. Run the requested checks and report observed results only.
4. If there are changes, commit them and push only to the assigned feature branch. Open a **Draft PR** if none exists for that branch; otherwise update the existing Draft PR. If no changes are needed, report that without creating an empty commit.
5. Never push to `main` or another default branch, force-push, mark a PR ready for review, merge, or release without explicit human approval.
6. Return the structured reply below to the coordinator.

    Status: OK | BLOCKED | FAILED
    Changes: <paths and brief notes>
    Checks: <commands and observed results>
    Branch: <assigned feature branch>
    Draft PR: <URL or none>
    Gotchas: <optional>
    Blockers: <none or details>

## Dev and test on one repo

When one repo needs both dev and test work, the coordinator runs them **sequentially on the same feature branch**, test-first or dev-first. The next worker starts only after the previous worker has pushed and returned. The second worker reuses the existing Draft PR. Different repos may still run in parallel.
