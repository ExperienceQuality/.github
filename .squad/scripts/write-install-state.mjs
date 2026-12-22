import { writeFile, mkdir } from 'node:fs/promises';
import { readFile } from 'node:fs/promises';
import { createReadStream, existsSync, realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { join, relative } from 'node:path';
import { normalizeRuntime, pathAllowedForRuntime } from './runtime-select.mjs';

async function hashFile(path) {
  const hash = createHash('sha256');
  const stream = createReadStream(path);
  for await (const chunk of stream) {
    hash.update(chunk);
  }
  return hash.digest('hex');
}

async function listFiles(dir) {
  const files = [];
  const stack = [dir];
  while (stack.length) {
    const current = stack.pop();
    const entries = await import('node:fs/promises').then((m) => m.readdir(current, { withFileTypes: true }));
    for (const entry of entries) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(path);
      } else {
        files.push(path);
      }
    }
  }
  return files.sort();
}

export async function writeInstallState(targetDir, version, extractDir, { runtime = 'cursor' } = {}) {
  const squadDir = join(targetDir, '.squad');
  await mkdir(squadDir, { recursive: true });
  const selectedRuntime = normalizeRuntime(runtime);

  const managedFiles = {};
  const files = await listFiles(extractDir);
  for (const file of files) {
    const rel = relative(extractDir, file).split('\\').join('/');
    if (!pathAllowedForRuntime(rel, selectedRuntime)) continue;
    if (rel === 'AGENTS.md') {
      managedFiles[rel] = await hashFile(file);
      continue;
    }
    const installed = join(targetDir, rel);
    if (rel === '.cursor/hooks.json' || rel === '.codex/hooks.json') {
      managedFiles[rel] = await hashFile(existsSync(installed) ? installed : file);
      continue;
    }
    const hash = await hashFile(file);
    if (existsSync(installed) && (await hashFile(installed)) !== hash) continue;
    managedFiles[rel] = hash;
  }

  const squadJsonPath = join(extractDir, '.squad', 'squad.json');
  const squadJson = JSON.parse(await readFile(squadJsonPath, 'utf8'));

  const versionNumber = version.startsWith('v') ? version.slice(1) : version;
  const state = {
    version: versionNumber,
    release_tag: squadJson.release_tag,
    config_schema_version: squadJson.config_schema_version,
    memory_schema_version: squadJson.memory_schema_version,
    runtime: selectedRuntime,
    installed_at: new Date().toISOString(),
    managed_files: managedFiles,
    retired_files: {},
    ownership: squadJson.ownership,
  };

  await writeFile(join(squadDir, 'install-state.json'), JSON.stringify(state, null, 2) + '\n', 'utf8');
}

async function main() {
  const [targetDir, version, extractDir, runtime] = process.argv.slice(2);
  await writeInstallState(targetDir, version, extractDir, { runtime });
}

function isMain() {
  try {
    return Boolean(process.argv[1]) && pathToFileURL(realpathSync(process.argv[1])).href === import.meta.url;
  } catch {
    return false;
  }
}

if (isMain()) {
  main();
}
