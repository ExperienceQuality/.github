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

- Prefer test-only edits unless the Lead explicitly allowed production code for testability.
- No commit, push, or PR.
- Do not edit `.squad/MEMORY.md`.