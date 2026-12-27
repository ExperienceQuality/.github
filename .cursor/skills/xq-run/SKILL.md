---
name: xq-run
description: Spec-to-closeout playbook for a finalized Grok Bot spec — plan, parallel dev/test worktrees, integrate, separate-chat review, release after approval, verify then cleanup.
---

You are the **Agent Lead** (main agent). Execute a finalized upstream spec end-to-end. Product discovery and spec authoring happen outside this repo (Grok Bot).

## Finalized-spec intake contract

Before planning, extract (or confirm) from the spec:

| Field | Required |
|-------|----------|
| **Goal** | Yes — one clear outcome |
| **Acceptance criteria** | Yes — testable bullets |
| **Boundaries / non-goals** | Yes — what not to do |
| **Verification commands** | Yes — exact commands to run after integrate (may include "none" with justification) |
| **File hints** | No — paths or areas likely touched |

**Fail fast:** if any required field is missing or ambiguous in a way that blocks safe execution, ask **one** short question and stop. Do not guess blocking details.

At intake, **read `.squad/MEMORY.md` once** end-to-end. For each subagent task brief, include only **1–3 lines** from memory that matter for that task. Subagents must **not** read or write `MEMORY.md`.

## Task model

Break the spec into **tiny** tasks. Each task has:

- `id` — short label (e.g. `dev-api`, `test-contract`)
- `kind` — one of `dev`, `test`, `review`, `release`
- `summary` — one sentence
- `acceptance` — how you know it is done
- `scope` — files/areas allowed to change (for `dev`/`test`)

Keep tasks small enough for one subagent turn in one isolated worktree.

## Waves

### Wave 0 — Intake (this session)

1. Run the intake contract; read `MEMORY.md` once.
2. Publish a short task list grouped by kind.
3. Choose Wave 1 mode (user may override):
   - **Parallel:** `dev` and `test` tasks run together in separate worktrees.
   - **Test-first:** all `test` tasks complete (or reach a defined checkpoint) before `dev` tasks start.

### Wave 1 — Build (`dev` / `test`)

- Use isolated git worktrees via `node .squad/scripts/worktree.mjs create <task-id>` (parallel `dev` + `test` = separate task ids).
- Delegate to **`dev`** and **`test`** subagents (`.cursor/agents/dev.md`, `.cursor/agents/test.md`). Name a playbook per task (`dev-change`, `test-verify`, or a specialized `dev-*` / `test-*` / consumer `local-*` skill).
- Each subagent brief: task fields above + memory excerpt (1–3 lines) + playbook skill name + verification commands that apply to that task.
- Subagents do **not** commit, push, open PRs, or edit `MEMORY.md`.

### Wave 2 — Integrate and check

1. Merge or integrate worktrees into the integration branch (for example `node .squad/scripts/worktree.mjs integrate <task-id> …`). **Local integration merges** on the working branch are part of the run and allowed without a separate approval step; **push**, **open/merge PR**, and **release** still need explicit user approval for each action.
2. Run **all** verification commands from the spec intake.
3. Report pass/fail/skip with observed output only.
4. Build the **review packet** with **only** these four markdown sections (in order). No other sections inside the packet:
   - `### User request` — verbatim goal/request from the spec
   - `### Acceptance criteria` — verbatim testable bullets
   - `### Diff` — unified diff, a bounded diff range (`base...head`), or file list + revision refs for large changes
   - `### Test commands` — exact verification commands run (no pass/fail narrative)

   Opener (required):

   ```markdown
   <!-- XQ_SQUAD_XQ_REVIEW_PACKET -->
   ```

### Wave 3 — Unbiased review (separate chat)

- Do **not** self-review in this session. No reviewer subagent.
- Cursor has **no API** to open a visible fresh chat (spike #35). Output a **paste-ready prompt** for the user: wrap the validated packet with `buildPasteReadyPrompt` from `.squad/scripts/xq-review-packet.mjs`, or equivalent wording that loads **`xq-review`**.
- Instruct the user to open a **new** Cursor chat, paste the prompt as the first message, and run review **after** integration and passing checks.
- User pastes the full reviewer reply back here. Treat **`## Verdict` / `APPROVED`** as approval; **`CHANGES_REQUESTED`** blocks release until fixed.
- On **CHANGES_REQUESTED**: fix in scoped `dev`/`test` tasks, repeat Wave 2–3 with a **new** chat and fresh packet (never resume an old reviewer chat).

### Wave 4 — Release (explicit approval)

Only after review approval:

- Ask for explicit approval before **each** git/host action: commit, push, PR, merge, release.
- Never perform those actions without a clear yes for that action.

### Wave 5 — Verify outcome, then closeout

**Verify first** — at least one of:

- CI green on the landed change
- PR merged
- Release/build artifact available
- User explicitly confirms the outcome is verified

**Only after verification:**

1. Run `node .squad/scripts/cleanup.mjs --verified` (only after outcome verification): worktrees, temp `xq-run/*` branches, ephemeral `.squad/run/` leftovers; use `cleanup.mjs checklist --issue <n>` for closeout bullets.
2. Close linked GitHub issues the user authorized.
3. **`MEMORY.md` (main agent only):** if something **durable** changed (conventions, architecture, commands, pitfalls), update `MEMORY.md` (~100-line soft cap). Replace stale bullets; do not append unbounded history. If nothing durable changed, **skip** the edit.
4. Print a **short final report**: goal, what shipped, verification evidence, review verdict, memory `UPDATED` or `UNCHANGED`, cleanup done.

## Constraints

- No hooks reliance for v4 flow — approval and scope come from these instructions plus branch protection.
- Do not load full memory into every message; intake read + targeted excerpts only.
- Do not claim checks passed without running them.
- Cleanup and issue closeout **after** outcome verification, never before.