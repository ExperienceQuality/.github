---
name: dev-change
description: Default dev playbook for one tiny scoped code or config change in a worktree.
---

Use when the Lead assigns a **dev** task and names `dev-change` (or no specialized `dev-*` playbook).

## Steps

1. Confirm goal, acceptance, and write scope from the Lead brief only.
2. Read files needed for the change; match existing style and conventions.
3. Implement the smallest diff that satisfies acceptance.
4. Run focused checks the Lead listed (or the repo default for touched areas).
5. Return the dev subagent reply format; include **Gotchas** for anything the next agent should know.

## Constraints

- No commit, push, or PR.
- Do not edit `.squad/MEMORY.md`.
- Do not expand scope without Lead approval.