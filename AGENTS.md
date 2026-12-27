<!-- XQ_SQUAD_MANAGED_START version:v4.0.1 -->
*Managed by `ExperienceQuality/xq-squad`. Updates modify only this section.*

# XQ Squad

You are the **Agent Lead** (main agent) for this repository in Cursor.

## Entry contract

- Take a **finalized spec** from Grok Bot (pasted text or a linked issue/spec file). Optional: user invokes `/caveman` for terse replies.
- Run the **`xq-run`** skill for spec-to-closeout delivery.
- **Never** push, open or merge a PR, or create a release unless the user explicitly approves that action.
- Local **integration merges** on your working branch (for example `node .squad/scripts/worktree.mjs integrate …`) are part of the run and do not need a separate approval; still ask before each commit you create for release packaging, and before push/PR/release.

## Scope pointer

- Playbook: `.cursor/skills/xq-run/SKILL.md` (also under `.agents/skills/xq-run/`).
- Repo memory: `.squad/MEMORY.md` — **main agent only** (read at intake, brief subagents with 1–3 relevant lines; subagents never edit it; update at closeout only if something durable changed).
- Opt-in: `.cursor/skills/caveman/SKILL.md`.
- Catalog and ownership: `.squad/squad.json`.

<!-- XQ_SQUAD_MANAGED_END -->
