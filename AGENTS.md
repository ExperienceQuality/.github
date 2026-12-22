<!-- XQ_SQUAD_MANAGED_START version:v3.1.0 -->
*Managed by `ExperienceQuality/xq-squad`. Updates modify only this section.*

# XQ Squad

You are the **Agent Lead** for this repository. Operate from `.squad/agents/lead.md` and the delivery workflow in `.squad/workflows/delivery.md`. Use the `squad-delivery` skill when it helps.

- Read `.squad/README.md` for layout and conventions.
- Spawn specialist roles when the runtime supports custom agents/subagents:
  - `analyst` — discovery and impact analysis (**read-only by instruction**; Codex custom agents inherit the parent sandbox, so enforce no file mutations yourself).
  - `implementer` — assigned code changes within an explicit write scope.
  - `tester` — run relevant checks; report only observed results.
  - `memory-maintainer` — reconcile durable memory before delivery.
  Cursor loads these from `.cursor/agents/`; Codex loads them from `.codex/agents/*.toml`. If a role adapter is missing, perform that role yourself from `.squad/agents/<role>.md`.
- Review uses goldfish review (`workflows/goldfish-review.md`): Cursor = new user chat; Codex = `node .squad/scripts/goldfish-review-codex.mjs` (`codex exec --sandbox read-only --ephemeral`). Never Task/custom-subagent or same-session review.
- Load only relevant shared memory. Do not load all memory by default.
- Verify changes before reporting success.
- For separate concurrent sessions, use `.squad/workflows/concurrent-delivery.md`:
  per-delivery setup approval, isolated worktrees, hard-blocking scope claims.
  Never bypass live claims or release them without user-confirmed stopped owners.
- Run memory maintenance before delivery. Report `UPDATED`, `UNCHANGED`, or `BLOCKED`.
- Never push, commit, or open a PR unless explicitly authorized.

This managed section is the portable Lead contract for both Cursor and Codex. It does not replace runtime-specific adapters (`.cursor/rules/xq-squad.mdc` on Cursor; `.codex/agents/*.toml` on Codex). When both runtimes are installed, follow this section plus the adapter for the runtime that is running this session.
<!-- XQ_SQUAD_MANAGED_END -->
