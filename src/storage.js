'use strict';

const fs = require('node:fs');
const path = require('node:path');

const { TASK_STATUSES } = require('./constants');
const { TaskCliError } = require('./errors');

const DATA_FILE_NAME = 'tasks.json';

function createEmptyDatabase() {
  return { nextId: 1, tasks: [] };
}

function getDatabasePath(cwd = process.cwd()) {
  return path.join(cwd, DATA_FILE_NAME);
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isValidIsoDate(value) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function describeFsError(error) {
  switch (error.code) {
    case 'EACCES':
    case 'EPERM':
      return 'permission denied';
    case 'EISDIR':
      return 'path is a directory';
    case 'ENOSPC':
      return 'no space left on device';
    case 'EROFS':
      return 'file system is read-only';
    default:
      return error.code || 'unknown file system error';
  }
}

/**
 * Pastikan bentuk data valid. Data yang rusak tidak boleh ditimpa.
 */
function validateDatabase(database) {
  if (!isPlainObject(database)) {
    throw new TaskCliError('Invalid database: root must be an object.');
  }

  if (!Number.isSafeInteger(database.nextId) || database.nextId < 1) {
    throw new TaskCliError('Invalid database: "nextId" must be a positive integer.');
  }

  if (!Array.isArray(database.tasks)) {
    throw new TaskCliError('Invalid database: "tasks" must be an array.');
  }

  const seenIds = new Set();
  let highestId = 0;

  database.tasks.forEach((task, index) => {
    if (!isPlainObject(task)) {
      throw new TaskCliError(`Invalid task at index ${index}: task must be an object.`);
    }

    if (!Number.isSafeInteger(task.id) || task.id < 1) {
      throw new TaskCliError(`Invalid task at index ${index}: "id" must be a positive integer.`);
    }

    if (seenIds.has(task.id)) {
      throw new TaskCliError(`Invalid database: duplicate task ID ${task.id}.`);
    }

    if (typeof task.description !== 'string' || task.description.trim() === '') {
      throw new TaskCliError(
        `Invalid task at index ${index}: "description" must be a non-empty string.`,
      );
    }

    if (!TASK_STATUSES.includes(task.status)) {
      throw new TaskCliError(
        `Invalid task at index ${index}: "status" must be todo, in-progress, or done.`,
      );
    }

    if (!isValidIsoDate(task.createdAt) || !isValidIsoDate(task.updatedAt)) {
      throw new TaskCliError(
        `Invalid task at index ${index}: "createdAt" and "updatedAt" must be ISO 8601 dates.`,
      );
    }

    seenIds.add(task.id);
    highestId = Math.max(highestId, task.id);
  });

  // nextId harus lebih besar dari semua ID yang ada agar ID tidak dipakai ulang.
  if (database.nextId <= highestId) {
    throw new TaskCliError(
      'Invalid database: "nextId" must be greater than every task ID.',
    );
  }
}

/**
 * Tulis ke file sementara lalu ganti nama. File lama tetap utuh bila penulisan gagal.
 */
function writeDatabase(filePath, database) {
  const json = `${JSON.stringify(database, null, 2)}\n`;
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;

  try {
    fs.writeFileSync(tempPath, json, { encoding: 'utf8', flag: 'wx' });
    fs.renameSync(tempPath, filePath);
  } catch (error) {
    try {
      fs.unlinkSync(tempPath);
    } catch {
      // File sementara mungkin belum dibuat; tidak ada yang perlu dibersihkan.
    }

    throw new TaskCliError(
      `Cannot write tasks.json: ${describeFsError(error)}. The file was not changed.`,
    );
  }
}

/**
 * Baca tasks.json dari folder kerja. Bila belum ada, buat database kosong.
 */
function loadDatabase(filePath) {
  let raw;

  try {
    raw = fs.readFileSync(filePath, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') {
      const database = createEmptyDatabase();
      writeDatabase(filePath, database);
      return database;
    }

    throw new TaskCliError(
      `Cannot read tasks.json: ${describeFsError(error)}. The file was not changed.`,
    );
  }

  let database;
  try {
    database = JSON.parse(raw);
  } catch {
    throw new TaskCliError(
      'Cannot read tasks.json: file is not valid JSON. Fix or remove it and try again.',
    );
  }

  try {
    validateDatabase(database);
  } catch (error) {
    if (error instanceof TaskCliError) {
      throw new TaskCliError(
        `Cannot read tasks.json: ${error.message} Fix or remove the file and try again.`,
      );
    }
    throw error;
  }

  return database;
}

function saveDatabase(filePath, database) {
  validateDatabase(database);
  writeDatabase(filePath, database);
}

module.exports = {
  createEmptyDatabase,
  getDatabasePath,
  loadDatabase,
  saveDatabase,
  validateDatabase,
};
