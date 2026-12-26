'use strict';

const { LIST_FILTERS } = require('./constants');
const { TaskCliError } = require('./errors');
const { getDatabasePath, loadDatabase, saveDatabase } = require('./storage');
const {
  addTask,
  deleteTask,
  getTasks,
  setTaskStatus,
  updateTask,
} = require('./tasks');

const HELP_TEXT = `Task Tracker CLI

Usage:
  task-cli add "description"
  task-cli update <id> "description"
  task-cli delete <id>
  task-cli mark-in-progress <id>
  task-cli mark-done <id>
  task-cli list [todo|in-progress|done|not-done]

Examples:
  task-cli add "Buy groceries"
  task-cli list not-done

Data is stored in tasks.json in the current directory.`;

function assertArgumentCount(command, args, expected, usage) {
  if (args.length !== expected) {
    throw new TaskCliError(
      `Invalid arguments for "${command}". Usage: ${usage}`,
    );
  }
}

function parseId(value) {
  if (!/^\d+$/.test(value)) {
    throw new TaskCliError(`Invalid ID "${value}": ID must be a positive integer.`);
  }

  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw new TaskCliError(`Invalid ID "${value}": ID must be a positive integer.`);
  }

  return id;
}

function formatTaskList(tasks) {
  if (tasks.length === 0) {
    return 'No tasks found.';
  }

  const headers = ['ID', 'STATUS', 'DESCRIPTION', 'CREATED AT', 'UPDATED AT'];
  const rows = tasks.map((task) => [
    String(task.id),
    task.status,
    task.description,
    task.createdAt,
    task.updatedAt,
  ]);

  const widths = headers.map((header, column) =>
    Math.max(header.length, ...rows.map((row) => row[column].length)),
  );

  return [headers, ...rows]
    .map((row) => row.map((cell, index) => cell.padEnd(widths[index])).join('  ').trimEnd())
    .join('\n');
}

/**
 * Jalankan satu perintah CLI dan kembalikan teks untuk stdout.
 */
function execute(argv, { cwd = process.cwd() } = {}) {
  if (argv.length === 0 || argv[0] === 'help' || argv[0] === '--help' || argv[0] === '-h') {
    if (argv.length > 1) {
      throw new TaskCliError(`Invalid arguments for "${argv[0]}". Usage: task-cli help`);
    }
    return HELP_TEXT;
  }

  const [command, ...args] = argv;
  const databasePath = getDatabasePath(cwd);

  switch (command) {
    case 'add': {
      assertArgumentCount(command, args, 1, 'task-cli add "description"');
      const database = loadDatabase(databasePath);
      const task = addTask(database, args[0]);
      saveDatabase(databasePath, database);
      return `Task added successfully (ID: ${task.id})`;
    }

    case 'update': {
      assertArgumentCount(command, args, 2, 'task-cli update <id> "description"');
      const id = parseId(args[0]);
      const database = loadDatabase(databasePath);
      updateTask(database, id, args[1]);
      saveDatabase(databasePath, database);
      return `Task updated successfully (ID: ${id})`;
    }

    case 'delete': {
      assertArgumentCount(command, args, 1, 'task-cli delete <id>');
      const id = parseId(args[0]);
      const database = loadDatabase(databasePath);
      deleteTask(database, id);
      saveDatabase(databasePath, database);
      return `Task deleted successfully (ID: ${id})`;
    }

    case 'mark-in-progress':
    case 'mark-done': {
      assertArgumentCount(command, args, 1, `task-cli ${command} <id>`);
      const id = parseId(args[0]);
      const status = command === 'mark-done' ? 'done' : 'in-progress';
      const database = loadDatabase(databasePath);
      setTaskStatus(database, id, status);
      saveDatabase(databasePath, database);
      return `Task marked as ${status} (ID: ${id})`;
    }

    case 'list': {
      if (args.length > 1) {
        throw new TaskCliError(
          'Invalid arguments for "list". Usage: task-cli list [todo|in-progress|done|not-done]',
        );
      }

      const filter = args[0] ?? null;
      if (filter !== null && !LIST_FILTERS.includes(filter)) {
        throw new TaskCliError(
          `Invalid status filter "${filter}". Use: todo, in-progress, done, not-done.`,
        );
      }

      const database = loadDatabase(databasePath);
      const tasks = getTasks(database, filter);
      if (tasks.length === 0) {
        return filter === null
          ? 'No tasks found. Add one with: task-cli add "Your task"'
          : `No tasks found with filter "${filter}".`;
      }
      return formatTaskList(tasks);
    }

    default:
      throw new TaskCliError(
        `Unknown command "${command}". Run "task-cli help" for usage.`,
      );
  }
}

/**
 * Entry point yang menangani error tanpa stack trace dan memakai exit code 1.
 */
function run(argv = process.argv.slice(2)) {
  try {
    const output = execute(argv);
    process.stdout.write(`${output}\n`);
  } catch (error) {
    const message =
      error instanceof TaskCliError ? error.message : 'An unexpected error occurred.';
    process.stderr.write(`Error: ${message}\n`);
    process.exitCode = 1;
  }
}

module.exports = { execute, run };
