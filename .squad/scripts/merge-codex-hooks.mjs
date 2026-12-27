// Merge-managed .codex/hooks.json. XQ Squad entries are identified by nested
// command strings referencing .codex/hooks/xq-squad-*. They are replaced with
// the distributed set. Consumer entries and other top-level keys are preserved.
import { readFile, writeFile, rename } from 'node:fs/promises';
import { dirname, join, basename } from 'node:path';

export const SQUAD_HOOK_MARKER = '.codex/hooks/xq-squad-';

const entryHasSquadCommand = (entry) => {
  if (!entry || typeof entry !== 'object') return false;
  const hooks = Array.isArray(entry.hooks) ? entry.hooks : [];
  return hooks.some(
    (h) => h && typeof h === 'object' && typeof h.command === 'string' && h.command.includes(SQUAD_HOOK_MARKER),
  );
};

export function stripSquadCodexHooksConfig(existing) {
  if (!existing || typeof existing !== 'object' || Array.isArray(existing)) {
    throw new Error('not an object');
  }
  if (existing.hooks !== undefined && (typeof existing.hooks !== 'object' || Array.isArray(existing.hooks))) {
    throw new Error('hooks is not an object');
  }
  const result = { ...existing };
  const hooks = {};
  for (const [event, entries] of Object.entries(existing.hooks || {})) {
    const kept = Array.isArray(entries) ? entries.filter((e) => !entryHasSquadCommand(e)) : entries;
    if (Array.isArray(kept) && kept.length) hooks[event] = kept;
  }
  if (Object.keys(hooks).length === 0) {
    delete result.hooks;
  } else {
    result.hooks = hooks;
  }
  return result;
}

export async function stripCodexSquadHooks(existingPath) {
  let text;
  try {
    text = await readFile(existingPath, 'utf8');
  } catch {
    return { status: 'absent', applied: false, deleted: false };
  }
  let existing;
  try {
    existing = JSON.parse(text);
    stripSquadCodexHooksConfig(existing);
  } catch (err) {
    return {
      status: 'conflict',
      applied: false,
      deleted: false,
      reason: `consumer hooks.json is not valid hooks config (${err.message})`,
    };
  }
  const stripped = stripSquadCodexHooksConfig({ ...existing });
  if (!stripped.hooks || Object.keys(stripped.hooks).length === 0) {
    const { unlink } = await import('node:fs/promises');
    await unlink(existingPath);
    return { status: 'deleted', applied: true, deleted: true };
  }
  const tmp = join(dirname(existingPath), `.${basename(existingPath)}.tmp`);
  await writeFile(tmp, `${JSON.stringify(stripped, null, 2)}\n`, 'utf8');
  await rename(tmp, existingPath);
  return { status: 'stripped', applied: true, deleted: false };
}

export function mergeCodexHooksConfig(existing, distributed) {
  const result = { ...existing };
  if (distributed.description && !result.description) result.description = distributed.description;
  const hooks = {};
  for (const [event, entries] of Object.entries(existing.hooks || {})) {
    const kept = Array.isArray(entries) ? entries.filter((e) => !entryHasSquadCommand(e)) : entries;
    if (!Array.isArray(kept) || kept.length) hooks[event] = kept;
  }
  for (const [event, entries] of Object.entries(distributed.hooks || {})) {
    hooks[event] = [...(Array.isArray(hooks[event]) ? hooks[event] : []), ...entries];
  }
  result.hooks = hooks;
  return result;
}

export async function mergeCodexHooks(existingPath, distributedPath, outputPath) {
  const distributed = JSON.parse(await readFile(distributedPath, 'utf8'));
  let text = null;
  try {
    text = await readFile(existingPath, 'utf8');
  } catch {}
  let merged;
  let status = 'created';
  if (text !== null) {
    let existing;
    try {
      existing = JSON.parse(text);
      if (!existing || typeof existing !== 'object' || Array.isArray(existing)) throw new Error('not an object');
      if (existing.hooks !== undefined && (typeof existing.hooks !== 'object' || Array.isArray(existing.hooks))) {
        throw new Error('hooks is not an object');
      }
    } catch (err) {
      await writeFile(`${existingPath}.squad-upstream`, JSON.stringify(distributed, null, 2) + '\n', 'utf8');
      return { status: 'conflict', reason: `consumer hooks.json is not valid hooks config (${err.message})` };
    }
    merged = mergeCodexHooksConfig(existing, distributed);
    status = 'merged';
  } else {
    merged = distributed;
  }
  const tmp = join(dirname(outputPath), `.${basename(outputPath)}.tmp`);
  await writeFile(tmp, JSON.stringify(merged, null, 2) + '\n', 'utf8');
  await rename(tmp, outputPath);
  return { status };
}

async function main() {
  const [existingPath, distributedPath, outputPath] = process.argv.slice(2);
  const res = await mergeCodexHooks(existingPath, distributedPath, outputPath || existingPath);
  if (res.status === 'conflict') {
    console.error(`Conflict: ${existingPath} ${res.reason}; upstream written to ${existingPath}.squad-upstream`);
    process.exit(1);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
