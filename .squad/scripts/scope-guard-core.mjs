// Shared scope-guard decision used by Cursor and Codex hooks.
// A write that lands in an ACTIVE delivery worktree must stay inside that
// delivery's claimed scope. A session running inside a delivery worktree must
// not write outside it. Everything else is allowed.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export function deliveryIdOf(dir) {
  const m = /[\\/]\.squad[\\/]worktrees[\\/]([a-z0-9]+(?:-[a-z0-9]+)*)(?:[\\/]|$)/.exec(dir || '');
  return m ? m[1] : null;
}

// realpath of the deepest existing ancestor, with the missing tail re-joined.
export function realish(p) {
  let cur = path.resolve(p);
  const tail = [];
  while (!fs.existsSync(cur)) {
    const parent = path.dirname(cur);
    if (parent === cur) break;
    tail.unshift(path.basename(cur));
    cur = parent;
  }
  try {
    cur = fs.realpathSync(cur);
  } catch {}
  return path.join(cur, ...tail);
}

const inside = (child, parent) => {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
};

export const deny = (why) => ({
  permission: 'deny',
  user_message: `XQ Squad scope guard: ${why}`,
  agent_message: `XQ Squad scope guard blocked this write: ${why}. Do not work around it; report BLOCKED to the Lead/user.`,
});

/**
 * @param {{ rawPath: string, projectDir: string, helpersRoot: string }} args
 * @returns {Promise<{ permission: 'allow' | 'deny', user_message?: string, agent_message?: string }>}
 */
export async function decideWritePath({ rawPath, projectDir, helpersRoot }) {
  if (!rawPath) return { permission: 'allow' };
  const project = projectDir;
  const file = realish(path.isAbsolute(rawPath) ? rawPath : path.join(project, rawPath));
  const sessionDelivery = deliveryIdOf(realish(project));

  let helpers;
  try {
    const load = (m) => import(pathToFileURL(path.join(helpersRoot, '.squad', 'scripts', m)).href);
    helpers = { registry: await load('delivery-registry.mjs'), scope: await load('delivery-scope.mjs') };
  } catch {
    return sessionDelivery ? deny('delivery helpers unavailable inside a delivery worktree') : { permission: 'allow' };
  }

  const reg = await helpers.registry.readRegistry({ repositoryPath: realish(project) });
  if (reg.status !== 'OK') {
    return sessionDelivery || deliveryIdOf(file)
      ? deny(`claim registry is indeterminate (${reg.code})`)
      : { permission: 'allow' };
  }
  const active = reg.records.filter((r) => r.state === 'ACTIVE');

  if (sessionDelivery) {
    const own = active.find((r) => r.deliveryId === sessionDelivery);
    if (!own) return deny(`delivery ${sessionDelivery} has no ACTIVE claim`);
    if (!inside(file, own.worktreePath)) return deny(`${rawPath} is outside delivery worktree ${own.worktreePath}`);
  }

  const owner = active.find((r) => inside(file, r.worktreePath));
  if (!owner) {
    return deliveryIdOf(file) ? deny(`${rawPath} is in an unclaimed delivery worktree`) : { permission: 'allow' };
  }
  const res = await helpers.scope.validateWritePaths({ worktreePath: owner.worktreePath, paths: [file], scope: owner.scope });
  if (res.status === 'OK') return { permission: 'allow' };
  const reason = res.violations?.[0]?.reason || res.message || res.code;
  return deny(`${rawPath} is outside the claimed scope of ${owner.deliveryId} (${reason})`);
}

/** Extract file targets from a Codex apply_patch command body. */
export function pathsFromApplyPatch(command) {
  if (typeof command !== 'string' || !command.trim()) return [];
  const paths = [];
  for (const line of command.split(/\r?\n/)) {
    const m = /^\*\*\*\s+(?:Add|Update|Delete|Move)\s+File:\s+(.+?)\s*$/.exec(line);
    if (m) paths.push(m[1].trim());
  }
  return paths;
}
