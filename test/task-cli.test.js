'use strict';

const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const projectRoot = path.resolve(__dirname, '..');
const cliPath = path.join(projectRoot, 'bin', 'task-cli.js');

function makeTempDir(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'task-cli-test-'));
  t.after(() => {
    fs.rmSync(directory, { recursive: true, force: true });
  });
  return directory;
}

function runCli(cwd, args) {
  return spawnSync(process.execPath, [cliPath, ...args], {
    cwd,
    encoding: 'utf8',
  });
}

function taskFilePath(cwd) {
  return path.join(cwd, 'tasks.json');
}

function readDatabase(cwd) {
  return JSON.parse(fs.readFileSync(taskFilePath(cwd), 'utf8'));
}

function assertFriendlyError(result, pattern) {
  assert.equal(result.status, 1);
  assert.match(result.stderr, pattern);
  assert.doesNotMatch(result.stderr, /\n\s+at /, 'stderr must not contain a stack trace');
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

test('package.json and entry point support the task-cli command', () => {
  const packageJson = JSON.parse(
    fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf8'),
  );
  assert.equal(packageJson.bin['task-cli'], 'bin/task-cli.js');

  const firstLine = fs.readFileSync(cliPath, 'utf8').split(/\r?\n/)[0];
  assert.equal(firstLine, '#!/usr/bin/env node');
});

test('no arguments and help show usage without creating tasks.json', (t) => {
  const cwd = makeTempDir(t);

  const noArgs = runCli(cwd, []);
  assert.equal(noArgs.status, 0);
  assert.equal(noArgs.stderr, '');
  assert.match(noArgs.stdout, /Task Tracker CLI/);
  assert.match(noArgs.stdout, /task-cli add "description"/);

  const help = runCli(cwd, ['help']);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /task-cli list/);
  assert.equal(fs.existsSync(taskFilePath(cwd)), false);
});

test('add creates tasks.json with the required task properties', (t) => {
  const cwd = makeTempDir(t);

  const result = runCli(cwd, ['add', '  Buy groceries  ']);
  assert.equal(result.status, 0);
  assert.equal(result.stderr, '');
  assert.equal(result.stdout.trim(), 'Task added successfully (ID: 1)');

  const database = readDatabase(cwd);
  assert.equal(database.nextId, 2);
  assert.equal(database.tasks.length, 1);

  const [task] = database.tasks;
  assert.equal(task.id, 1);
  assert.equal(task.description, 'Buy groceries');
  assert.equal(task.status, 'todo');
  assert.equal(task.createdAt, task.updatedAt);
  assert.equal(Number.isNaN(Date.parse(task.createdAt)), false);
});

test('list handles empty data, all tasks, every filter, and not-done', (t) => {
  const cwd = makeTempDir(t);

  const empty = runCli(cwd, ['list']);
  assert.equal(empty.status, 0);
  assert.match(empty.stdout, /No tasks found/);
  assert.deepEqual(readDatabase(cwd), { nextId: 1, tasks: [] });

  const emptyFiltered = runCli(cwd, ['list', 'done']);
  assert.equal(emptyFiltered.status, 0);
  assert.match(emptyFiltered.stdout, /No tasks found with filter "done"/);

  assert.equal(runCli(cwd, ['add', 'Task A']).status, 0);
  assert.equal(runCli(cwd, ['add', 'Task B']).status, 0);
  assert.equal(runCli(cwd, ['add', 'Task C']).status, 0);
  assert.equal(runCli(cwd, ['mark-in-progress', '1']).status, 0);
  assert.equal(runCli(cwd, ['mark-done', '2']).status, 0);

  const all = runCli(cwd, ['list']);
  assert.equal(all.status, 0);
  assert.match(all.stdout, /Task A/);
  assert.match(all.stdout, /Task B/);
  assert.match(all.stdout, /Task C/);

  const todo = runCli(cwd, ['list', 'todo']);
  assert.match(todo.stdout, /Task C/);
  assert.doesNotMatch(todo.stdout, /Task A|Task B/);

  const inProgress = runCli(cwd, ['list', 'in-progress']);
  assert.match(inProgress.stdout, /Task A/);
  assert.doesNotMatch(inProgress.stdout, /Task B|Task C/);

  const done = runCli(cwd, ['list', 'done']);
  assert.match(done.stdout, /Task B/);
  assert.doesNotMatch(done.stdout, /Task A|Task C/);

  const notDone = runCli(cwd, ['list', 'not-done']);
  assert.match(notDone.stdout, /Task A/);
  assert.match(notDone.stdout, /Task C/);
  assert.doesNotMatch(notDone.stdout, /Task B/);
});

test('update changes the description and updatedAt but not createdAt', async (t) => {
  const cwd = makeTempDir(t);
  assert.equal(runCli(cwd, ['add', 'First task']).status, 0);
  assert.equal(runCli(cwd, ['add', 'Second task']).status, 0);

  const before = readDatabase(cwd);
  await delay(20);

  const result = runCli(cwd, ['update', '1', '  Updated first task  ']);
  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim(), 'Task updated successfully (ID: 1)');

  const after = readDatabase(cwd);
  assert.equal(after.tasks[0].description, 'Updated first task');
  assert.equal(after.tasks[0].createdAt, before.tasks[0].createdAt);
  assert.notEqual(after.tasks[0].updatedAt, before.tasks[0].updatedAt);
  assert.deepEqual(after.tasks[1], before.tasks[1]);
  assert.equal(after.nextId, before.nextId);
});

test('delete removes a task and IDs are never reused', (t) => {
  const cwd = makeTempDir(t);
  assert.equal(runCli(cwd, ['add', 'First task']).status, 0);
  assert.equal(runCli(cwd, ['add', 'Second task']).status, 0);

  const result = runCli(cwd, ['delete', '2']);
  assert.equal(result.status, 0);
  assert.equal(result.stdout.trim(), 'Task deleted successfully (ID: 2)');

  const afterDelete = readDatabase(cwd);
  assert.deepEqual(afterDelete.tasks.map((task) => task.id), [1]);
  assert.equal(afterDelete.nextId, 3);

  const next = runCli(cwd, ['add', 'Third task']);
  assert.equal(next.status, 0);
  assert.equal(next.stdout.trim(), 'Task added successfully (ID: 3)');
  assert.deepEqual(readDatabase(cwd).tasks.map((task) => task.id), [1, 3]);
});

test('mark-in-progress and mark-done update status and updatedAt', async (t) => {
  const cwd = makeTempDir(t);
  assert.equal(runCli(cwd, ['add', 'Move me']).status, 0);
  const created = readDatabase(cwd).tasks[0];

  await delay(20);
  const inProgress = runCli(cwd, ['mark-in-progress', '1']);
  assert.equal(inProgress.status, 0);
  assert.equal(inProgress.stdout.trim(), 'Task marked as in-progress (ID: 1)');

  const afterInProgress = readDatabase(cwd).tasks[0];
  assert.equal(afterInProgress.status, 'in-progress');
  assert.notEqual(afterInProgress.updatedAt, created.updatedAt);

  await delay(20);
  const done = runCli(cwd, ['mark-done', '1']);
  assert.equal(done.status, 0);
  assert.equal(done.stdout.trim(), 'Task marked as done (ID: 1)');
  assert.equal(readDatabase(cwd).tasks[0].status, 'done');
});

test('invalid commands, arguments, IDs, and filters exit with code 1', (t) => {
  const cwd = makeTempDir(t);
  assert.equal(runCli(cwd, ['add', 'Seed task']).status, 0);

  assertFriendlyError(runCli(cwd, ['unknown']), /Unknown command "unknown"/);
  assertFriendlyError(runCli(cwd, ['help', 'extra']), /Invalid arguments/);
  assertFriendlyError(runCli(cwd, ['add']), /Invalid arguments/);
  assertFriendlyError(runCli(cwd, ['add', 'one', 'two']), /Invalid arguments/);
  assertFriendlyError(runCli(cwd, ['add', '   ']), /Description cannot be empty/);
  assertFriendlyError(runCli(cwd, ['update', '1']), /Invalid arguments/);
  assertFriendlyError(runCli(cwd, ['delete']), /Invalid arguments/);
  assertFriendlyError(runCli(cwd, ['repeat']), /Unknown command/);
  assertFriendlyError(runCli(cwd, ['mark-done']), /Invalid arguments/);
  assertFriendlyError(runCli(cwd, ['list', 'todo', 'done']), /Invalid arguments/);
  assertFriendlyError(runCli(cwd, ['list', 'blocked']), /Invalid status filter/);

  assertFriendlyError(runCli(cwd, ['update', 'abc', 'New']), /ID must be a positive integer/);
  assertFriendlyError(runCli(cwd, ['delete', '0']), /ID must be a positive integer/);
  assertFriendlyError(runCli(cwd, ['mark-done', '1.5']), /ID must be a positive integer/);
  assertFriendlyError(runCli(cwd, ['mark-in-progress', '-1']), /ID must be a positive integer/);
  assertFriendlyError(runCli(cwd, ['delete', '99']), /Task with ID 99 not found/);
  assertFriendlyError(runCli(cwd, ['update', '99', 'New']), /Task with ID 99 not found/);
  assertFriendlyError(runCli(cwd, ['mark-done', '99']), /Task with ID 99 not found/);
});

test('corrupt or invalid tasks.json is reported and never overwritten', (t) => {
  const cwd = makeTempDir(t);
  const filePath = taskFilePath(cwd);
  const corruptContent = '{"nextId": 2, "tasks": [';
  fs.writeFileSync(filePath, corruptContent, 'utf8');

  assertFriendlyError(
    runCli(cwd, ['add', 'Do not overwrite']),
    /Cannot read tasks\.json: file is not valid JSON/,
  );
  assert.equal(fs.readFileSync(filePath, 'utf8'), corruptContent);

  const invalidSchema = JSON.stringify({
    nextId: 1,
    tasks: [
      {
        id: 1,
        description: 'Broken status',
        status: 'blocked',
        createdAt: '2026-01-01T00:00:00.000Z',
        updatedAt: '2026-01-01T00:00:00.000Z',
      },
    ],
  });
  fs.writeFileSync(filePath, invalidSchema, 'utf8');

  assertFriendlyError(
    runCli(cwd, ['list']),
    /Cannot read tasks\.json: Invalid task at index 0/,
  );
  assert.equal(fs.readFileSync(filePath, 'utf8'), invalidSchema);
});

test('an unreadable tasks.json path fails without a stack trace', (t) => {
  const cwd = makeTempDir(t);
  fs.mkdirSync(taskFilePath(cwd));

  assertFriendlyError(
    runCli(cwd, ['list']),
    /Cannot read tasks\.json: path is a directory/,
  );
  assert.equal(fs.statSync(taskFilePath(cwd)).isDirectory(), true);
});
