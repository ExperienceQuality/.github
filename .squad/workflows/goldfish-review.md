# Goldfish review

Required change review for every delivery. The reviewer must not inherit the
Lead's, implementer's, or tester's conversation.

Precedent: spike #35 (`docs/spike-35-visible-reviewer-chat.md`). Decisions for
#36 / #42: no Task subagent, no side chat, no same-session review, no Lead
fallback as reviewer. Runtime adapters differ only in **how** the fresh
reviewer session is opened:

| Runtime | How the reviewer runs |
| --- | --- |
| **Cursor** | User opens a **new, visible** chat and pastes the packet (v3.0.0 flow; unchanged). |
| **Codex** (CLI, desktop, IDE) | Lead runs `codex exec --sandbox read-only --ephemeral` with the packet (automated; #42). |

## When

After **Integration** (full diff known), before **Verification** completes the
delivery path. The Lead stops with status `BLOCKED` at review until a goldfish
result returns (or review cannot complete).

## Lead obligations (all runtimes)

1. Never delegate review to a `reviewer` Task/custom subagent. The Cursor
   `.cursor/agents/reviewer.md` profile is retired; do not spawn or resume a
   reviewer subagent on any runtime.
2. Never review in the session that produced the change. Never "embody" the
   reviewer role in the Lead chat.
3. Build exactly one **four-field packet** (format below). No other sections,
   commentary, or attachments inside the packet.
4. When a review returns, include it **verbatim** in the Delivery report. Do
   not edit findings or the overall verdict.
5. If review cannot run or returns an invalid verdict, report `BLOCKED` at
   review. Do not self-review or fall back to a subagent / same-session review.

## Cursor path (manual new chat)

1. Do not use Cursor side chats (`/side`, "Ask in Side Chat", Shift+Cmd+S /
   Shift+Ctrl+S) for review.
2. Copy the full paste-ready packet to the user and instruct them to open a
   **new** Cursor chat, paste it as the first message, and run the review.
   Each delivery review (including re-reviews after fixes) requires a **new**
   chat; never resume an old reviewer chat.
3. If the user will not open the chat, report `BLOCKED` at review.

## Codex path (automated `codex exec`)

1. Prefer the helper (from the repository root or delivery worktree):

   ```bash
   node .squad/scripts/goldfish-review-codex.mjs <<'EOF'
   <!-- XQ_SQUAD_GOLDFISH_REVIEW_PACKET -->
   ...four fields...
   EOF
   ```

   Equivalent direct invocation (helper preferred — it validates the verdict):

   ```bash
   codex exec --sandbox read-only --ephemeral "$(cat <<'EOF'
   <reviewer override preamble + packet>
   EOF
   )"
   ```

2. Every review, including re-reviews after fixes, is a **brand-new**
   `--ephemeral` `codex exec` call. Never `codex exec resume`, never `codex
   fork`, never reuse a prior reviewer session id.
3. The reviewer prompt (built by the helper) **suppresses** `AGENTS.md` Agent
   Lead behavior: the ephemeral session must act only as the goldfish reviewer,
   must not spawn subagents, and must not start delivery.
4. `--sandbox read-only` is mandatory so the reviewer cannot modify workspace
   files even if prompted.
5. Capture **stdout** as the review verdict. If `codex` is missing, the command
   fails, exits non-zero, or stdout lacks a valid `## Review status` /
   `Overall:` line, stop and report `BLOCKED`. No same-session or subagent
   fallback.

## Packet format

The packet is one markdown block. It must contain **only** these four sections
in this order, plus the opener line that activates the reviewer skill. No other
sections, commentary, or attachments inside the packet.

```markdown
<!-- XQ_SQUAD_GOLDFISH_REVIEW_PACKET -->
Use the `goldfish-review` skill. You are the goldfish reviewer only, not the Agent Lead.

### User request
<verbatim user request for this delivery>

### Acceptance criteria
<verbatim acceptance criteria>

### Diff
<unified diff, diff range, or explicit file list + revision refs the reviewer must read>

### Test commands
<commands the tester ran or should have run; no pass/fail narrative>
```

**Forbidden inside the packet:** implementer or tester notes, plans, commit
messages used as rationale, links to prior chats, "why this is correct"
explanations, subagent transcripts, or evidence that the implementer already
explained away a defect.

The Lead may attach paths for the reviewer to read via the repo, but the packet
body still lists only the four sections.

## Reviewer session behavior

Whether opened as a Cursor chat or a `codex exec` session:

- Act only as the reviewer per `.squad/agents/reviewer.md`.
- Do not start intake, delivery, claims, worktrees, commits, pushes, or PRs.
- Read the diff and acceptance criteria from the packet; inspect the repository
  as needed to verify claims.
- Do not trust implementer or tester narrative that is not in the four packet
  fields.
- Prefer read-only work. On Codex, the `read-only` sandbox is the write fence.
  On Cursor, do not rely on Ask mode or CLI `--mode ask` as a write fence
  (see spike #35); git-guard still applies if the reviewer attempts commits.

## Return format

The reviewer ends with this structure (from `.squad/agents/reviewer.md`):

```markdown
## Findings
| Severity | Location | Issue | Fix |
|---|---|---|---|
| ... | ... | ... | ... |

## Review status
- Correctness: ...
- Tests verified: yes / no / partial
- Overall: approve / request changes / cannot complete
```

On Cursor, the user pastes this full reply back to the Lead unchanged. On Codex,
the Lead takes `codex exec` stdout (validated by the helper) as that reply.

The Lead treats `request changes` or `cannot complete` like any other review
blocker before Delivery.
