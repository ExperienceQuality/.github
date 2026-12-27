#!/usr/bin/env node
// v4 post-verify cleanup: remove task worktrees/branches and ephemeral .squad/run/ files.
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import path from 'node:path';
import fs from 'node:fs/promises';
import { readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { mainWorktreeRoot } from './delivery-worktree.mjs';
import { loadState, saveState, STATE_NAME } from './worktree.mjs';

export function closeoutChecklist(issues = []) {
  return {
    closeLinkedIssues: issues.length
      ? issues.map((n) => `Close GitHub issue #${n} if the user authorized closeout.`)
      : ['Close linked GitHub issues only if the user authorized closeout.'],
    confirmOutcome: ['Confirm CI green, PR merged, or user explicitly verified the outcome.'],
    memory: ['Update .squad/MEMORY.md only if something durable changed (main agent).'],
    report: ['Print the short final xq-run closeout report.'],
  };
}

function gitSync(cwd, args) {
  return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8' }).trim();
}

function emit(obj, exitCode = 0) {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
  if (exitCode) process.exit(exitCode);
}

export class CleanupError extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    this.code = code;
    this.extra = extra;
  }
}

export async function runCleanup(repositoryPath, { verified = false, issues = [] } = {}) {
  if (!verified) {
    throw new CleanupError(
      'VERIFICATION_REQUIRED',
      'refusing cleanup without outcome verification; pass --verified after CI/merge/user confirmation',
    );
  }

  const mainRoot = (await mainWorktreeRoot(repositoryPath)) || repositoryPath;
  const state = await loadState(mainRoot);
  const removed = [];

  for (const task of Object.values(state.tasks)) {
    const wt = task.worktreePath;
    try {
      execFileSync('git', ['-C', mainRoot, 'worktree', 'remove', '--force', wt], {
        stdio: 'pipe',
      });
    } catch {
      // worktree may already be gone
    }
    try {
      gitSync(mainRoot, ['branch', '-D', task.branch]);
    } catch {
      // branch may already be deleted
    }
    removed.push(task.taskId);
  }

  state.tasks = {};
  await saveState(mainRoot, state);

  const runDir = path.join(mainRoot, '.squad/run');
  const runCleared = [];
  try {
    for (const name of readdirSync(runDir)) {
      if (name === 'main.lock') continue; // legacy concurrent-delivery mutex; never delete blindly
      const p = path.join(runDir, name);
      if (name === STATE_NAME || name.endsWith('.tmp')) {
        await fs.rm(p, { force: true });
        runCleared.push(name);
      }
    }
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }

  return { removedWorktrees: removed, runCleared, checklist: closeoutChecklist(issues) };
}

async function main(argv, repositoryPath = process.cwd()) {
  const { values, positionals } = parseArgs({
    args: argv,
    options: {
      verified: { type: 'boolean', default: false },
      issue: { type: 'string', multiple: true },
      repo: { type: 'string' },
    },
    allowPositionals: true,
  });
  const repo = values.repo || repositoryPath;
  if (positionals[0] === 'checklist') {
    const issues = values.issue?.map((s) => Number(s)).filter((n) => Number.isFinite(n)) || [];
    emit({ status: 'OK', checklist: closeoutChecklist(issues) });
    return;
  }
  const result = await runCleanup(repo, {
    verified: values.verified,
    issues: values.issue?.map((s) => Number(s)).filter((n) => Number.isFinite(n)),
  });
  emit({ status: 'OK', ...result });
}

const isMain = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  main(process.argv.slice(2)).catch((err) => {
    const payload =
      err instanceof CleanupError
        ? { status: 'ERROR', code: err.code, message: err.message, ...err.extra }
        : { status: 'ERROR', code: 'UNEXPECTED', message: String(err?.message || err) };
    emit(payload, 1);
  });
}