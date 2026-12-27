#!/usr/bin/env node
// v4 xq-run worktree helper: create isolated task worktrees, list, integrate merges.
// Lightweight alternative to concurrent-delivery claim/registry machinery.
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import path from 'node:path';
import fs from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import {
  gitOut,
  gitTry,
  resolveRepository,
  mainWorktreeRoot,
  ensureExcludeLine,
} from './delivery-worktree.mjs';

export const STATE_NAME = 'v4-worktrees.json';
export const BRANCH_PREFIX = 'xq-run/';
const TASK_ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function stateFile(mainRoot) {
  return path.join(mainRoot, '.squad/run', STATE_NAME);
}

export async function loadState(mainRoot) {
  try {
    const raw = JSON.parse(await fs.readFile(stateFile(mainRoot), 'utf8'));
    return raw?.version === 1 && raw.tasks && typeof raw.tasks === 'object'
      ? raw
      : { version: 1, tasks: {} };
  } catch (err) {
    if (err.code === 'ENOENT') return { version: 1, tasks: {} };
    throw err;
  }
}

export async function saveState(mainRoot, state) {
  await fs.mkdir(path.dirname(stateFile(mainRoot)), { recursive: true });
  await fs.writeFile(stateFile(mainRoot), `${JSON.stringify(state, null, 2)}\n`);
}

const GIT_IDENTITY = ['-c', 'user.name=xq-squad', '-c', 'user.email=xq-squad@local'];

function gitSync(cwd, args, { identity = false } = {}) {
  const prefix = identity ? GIT_IDENTITY : [];
  return execFileSync('git', ['-C', cwd, ...prefix, ...args], { encoding: 'utf8' }).trim();
}

function emit(obj, exitCode = 0) {
  process.stdout.write(`${JSON.stringify(obj)}\n`);
  if (exitCode) process.exit(exitCode);
}

export class WorktreeError extends Error {
  constructor(code, message, extra = {}) {
    super(message);
    this.code = code;
    this.extra = extra;
  }
}

function parseTaskId(taskId) {
  if (!taskId || !TASK_ID_RE.test(taskId)) {
    throw new WorktreeError('INVALID_TASK_ID', 'task id must be lowercase-hyphenated');
  }
  return taskId;
}

export async function createTaskWorktree(repositoryPath, taskId, baseRef = 'HEAD') {
  parseTaskId(taskId);
  const { commonDir } = await resolveRepository(repositoryPath);
  const mainRoot = (await mainWorktreeRoot(repositoryPath)) || repositoryPath;
  const excludeBlock = await ensureExcludeLine(commonDir);
  if (excludeBlock) {
    throw new WorktreeError(excludeBlock.code, excludeBlock.message);
  }

  const state = await loadState(mainRoot);
  if (state.tasks[taskId]) {
    throw new WorktreeError('TASK_EXISTS', `task ${taskId} already exists`);
  }

  const branch = `${BRANCH_PREFIX}${taskId}`;
  const worktreePath = path.join(mainRoot, '.squad/worktrees', taskId);
  gitSync(mainRoot, ['rev-parse', '--verify', `${baseRef}^{commit}`]);

  if (
    await gitTry(mainRoot, ['show-ref', '--verify', '--end-of-options', `refs/heads/${branch}`])
  ) {
    throw new WorktreeError('BRANCH_EXISTS', branch);
  }

  await fs.mkdir(path.dirname(worktreePath), { recursive: true });
  execFileSync(
    'git',
    ['-C', mainRoot, 'worktree', 'add', '-B', branch, worktreePath, baseRef],
    { stdio: 'inherit' },
  );

  state.tasks[taskId] = {
    taskId,
    branch,
    worktreePath,
    baseRef,
    status: 'active',
    createdAt: new Date().toISOString(),
  };
  await saveState(mainRoot, state);
  return state.tasks[taskId];
}

export async function listTaskWorktrees(repositoryPath) {
  const mainRoot = (await mainWorktreeRoot(repositoryPath)) || repositoryPath;
  const state = await loadState(mainRoot);
  return Object.values(state.tasks);
}

export async function integrateTasks(repositoryPath, { intoRef, taskIds } = {}) {
  const mainRoot = (await mainWorktreeRoot(repositoryPath)) || repositoryPath;
  const state = await loadState(mainRoot);
  const ids =
    taskIds?.length > 0 ? taskIds.map(parseTaskId) : Object.keys(state.tasks).filter(
        (id) => state.tasks[id].status === 'active',
      );

  if (ids.length === 0) {
    throw new WorktreeError('NO_TASKS', 'no tasks to integrate');
  }

  const beforeTree = gitSync(mainRoot, ['status', '--porcelain']);
  if (intoRef) {
    gitSync(mainRoot, ['checkout', intoRef]);
  }

  const integrated = [];
  for (const id of ids) {
    const task = state.tasks[id];
    if (!task) throw new WorktreeError('UNKNOWN_TASK', id);
    try {
      gitSync(mainRoot, ['merge', '--no-edit', task.branch], { identity: true });
      task.status = 'integrated';
      task.integratedAt = new Date().toISOString();
      integrated.push(id);
    } catch {
      let conflicts = [];
      try {
        conflicts = gitSync(mainRoot, ['diff', '--name-only', '--diff-filter=U'])
          .split('\n')
          .filter(Boolean);
      } catch {
        conflicts = [];
      }
      await gitTry(mainRoot, ['merge', '--abort']);
      throw new WorktreeError('MERGE_CONFLICT', `merge of ${task.branch} failed; merge aborted`, {
        taskId: id,
        branch: task.branch,
        conflicts,
        recoverable: true,
        workingTreeBefore: beforeTree,
      });
    }
  }

  await saveState(mainRoot, state);
  return { integrated, branch: gitSync(mainRoot, ['branch', '--show-current']) };
}

async function main(argv, repositoryPath = process.cwd()) {
  const { values, positionals } = parseArgs({
    args: argv,
    options: {
      base: { type: 'string', default: 'HEAD' },
      into: { type: 'string' },
      task: { type: 'string', multiple: true },
      repo: { type: 'string' },
    },
    allowPositionals: true,
  });
  const repo = values.repo || repositoryPath;
  const cmd = positionals[0];
  if (cmd === 'create') {
    const taskId = parseTaskId(positionals[1]);
    const task = await createTaskWorktree(repo, taskId, values.base);
    emit({ status: 'OK', task });
    return;
  }
  if (cmd === 'list') {
    const tasks = await listTaskWorktrees(repo);
    emit({ status: 'OK', tasks });
    return;
  }
  if (cmd === 'integrate') {
    const result = await integrateTasks(repo, { intoRef: values.into, taskIds: values.task });
    emit({ status: 'OK', ...result });
    return;
  }
  throw new WorktreeError(
    'USAGE',
    'usage: worktree.mjs <create <task-id>|list|integrate> [--base REF] [--into REF] [--task id...]',
  );
}

function toErrorPayload(err) {
  if (err instanceof WorktreeError) {
    return { status: 'ERROR', code: err.code, message: err.message, ...err.extra };
  }
  return { status: 'ERROR', code: 'UNEXPECTED', message: String(err?.message || err) };
}

const isMain = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (isMain) {
  main(process.argv.slice(2)).catch((err) => {
    emit(toErrorPayload(err), 1);
  });
}