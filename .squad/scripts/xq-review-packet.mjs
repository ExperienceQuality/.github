// Packet validation for v4 xq-review (Cursor fresh-chat path only).

export const PACKET_MARKER = 'XQ_SQUAD_XQ_REVIEW_PACKET';

export const PACKET_SECTIONS = [
  '### User request',
  '### Acceptance criteria',
  '### Diff',
  '### Test commands',
];

export function validatePacket(text) {
  if (!text || typeof text !== 'string') return 'packet must be a string';
  if (!text.includes(`<!-- ${PACKET_MARKER} -->`)) return `missing <!-- ${PACKET_MARKER} --> marker`;
  let idx = -1;
  for (const heading of PACKET_SECTIONS) {
    const at = text.indexOf(heading);
    if (at === -1) return `missing section ${heading}`;
    if (at < idx) return `sections must appear in order (${heading})`;
    idx = at;
  }
  return null;
}

const VERDICT_RE = /^## Verdict\s*\r?\n(APPROVED|CHANGES_REQUESTED)\s*$/m;

export function validateVerdict(text) {
  if (!text || typeof text !== 'string') return 'verdict must be a string';
  if (!text.includes('## Findings')) return 'missing ## Findings';
  if (!VERDICT_RE.test(text)) {
    return '## Verdict must be exactly APPROVED or CHANGES_REQUESTED on the line after the heading';
  }
  return null;
}

export function buildPasteReadyPrompt(packetBody) {
  const err = validatePacket(packetBody);
  if (err) throw new Error(err);
  return `Load the \`xq-review\` skill and follow it. You are the unbiased reviewer only — not the Agent Lead.

${packetBody.trim()}`;
}