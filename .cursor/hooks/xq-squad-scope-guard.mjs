// XQ Squad Cursor hook (preToolUse, Write|Delete). This adds to the shared
// claim helpers and does not replace them. A write that lands in an ACTIVE
// delivery worktree must stay inside that delivery's claimed scope. A session
// running inside a delivery worktree must not write outside it. Everything
// else is allowed, so serial use in the main checkout is unchanged.
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { readStdinJson, respond, projectDir, deliveryIdOf, HOOK_ROOT } from './xq-squad-hook-io.mjs';
import { decideWritePath, deny } from '../../.squad/scripts/scope-guard-core.mjs';

function targetPath(input) {
  const ti = input?.tool_input && typeof input.tool_input === 'object' ? input.tool_input : {};
  const p = ti.file_path ?? ti.path ?? ti.target_file ?? input?.file_path;
  return typeof p === 'string' && p.length > 0 ? p : null;
}

export async function decide(input, { helpersRoot = HOOK_ROOT } = {}) {
  const raw = targetPath(input);
  if (!raw) return { permission: 'allow' };
  return decideWritePath({ rawPath: raw, projectDir: projectDir(input), helpersRoot });
}

if (process.argv[1] && pathToFileURL(fs.realpathSync(process.argv[1])).href === import.meta.url) {
  const input = await readStdinJson();
  let out;
  try {
    out = await decide(input);
  } catch (err) {
    out = deliveryIdOf(projectDir(input)) ? deny(`hook error: ${err.message}`) : { permission: 'allow' };
  }
  respond(out);
}