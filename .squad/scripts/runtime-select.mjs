// Shared runtime selection for install/upgrade (cursor | codex | both).
export const RUNTIMES = new Set(['cursor', 'codex', 'both']);

export function normalizeRuntime(value, fallback = 'cursor') {
  if (value == null || value === '') return fallback;
  const v = String(value).trim().toLowerCase();
  if (!RUNTIMES.has(v)) {
    throw new Error(`runtime must be cursor|codex|both, got ${value}`);
  }
  return v;
}

/** Whether a distribution-relative path should be installed for this runtime. */
export function pathAllowedForRuntime(rel, runtime) {
  const r = normalizeRuntime(runtime);
  const norm = String(rel).split('\\').join('/');
  if (norm === 'AGENTS.md' || norm.startsWith('.squad/')) return true;
  if (norm.startsWith('.cursor/')) return r === 'cursor' || r === 'both';
  if (norm.startsWith('.codex/') || norm.startsWith('.agents/')) return r === 'codex' || r === 'both';
  return false;
}

export function adapterRootsForRuntime(runtime) {
  const r = normalizeRuntime(runtime);
  if (r === 'cursor') return ['.cursor'];
  if (r === 'codex') return ['.codex', '.agents'];
  return ['.cursor', '.codex', '.agents'];
}
