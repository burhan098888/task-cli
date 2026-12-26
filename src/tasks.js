'use strict';

const { LIST_FILTERS, TASK_STATUSES } = require('./constants');
const { TaskCliError } = require('./errors');

function validateDescription(description) {
  if (typeof description !== 'string' || description.trim() === '') {
    throw new TaskCliError('Description cannot be empty.');
  }

  return description.trim();
}

function normalizeNow(now) {
  const date = now instanceof Date ? now : new Date(now);
  if (Number.isNaN(date.getTime())) {
    throw new TaskCliError('Internal error: invalid current time.');
  }
  return date.toISOString();
}

/**
 * Tambah tugas baru. nextId hanya bertambah, termasuk setelah tugas dihapus,
 * sehingga ID tidak pernah dipakai ulang.
 */
function addTask(database, description, now = new Date()) {
  const cleanDescription = validateDescription(description);

  if (database.nextId > Number.MAX_SAFE_INTEGER) {
    throw new TaskCliError('Cannot create a new task: task IDs are exhausted.');
  }

  const timestamp = normalizeNow(now);
  const task = {
    id: database.nextId,
    description: cleanDescription,
    status: 'todo',
    createdAt: timestamp,
    updatedAt: timestamp,
  };

  database.tasks.push(task);
  database.nextId += 1;
  return task;
}

function findTaskById(database, id) {
  const task = database.tasks.find((item) => item.id === id);
  if (!task) {
    throw new TaskCliError(`Task with ID ${id} not found.`);
  }
  return task;
}

/**
 * Ubah deskripsi tugas. updatedAt hanya berubah bila deskripsi berbeda.
 */
function updateTask(database, id, description, now = new Date()) {
  const cleanDescription = validateDescription(description);
  const task = findTaskById(database, id);

  if (task.description !== cleanDescription) {
    task.description = cleanDescription;
    task.updatedAt = normalizeNow(now);
  }

  return task;
}

function deleteTask(database, id) {
  const index = database.tasks.findIndex((task) => task.id === id);
  if (index === -1) {
    throw new TaskCliError(`Task with ID ${id} not found.`);
  }

  const [deletedTask] = database.tasks.splice(index, 1);
  return deletedTask;
}

function setTaskStatus(database, id, status, now = new Date()) {
  if (!TASK_STATUSES.includes(status)) {
    throw new TaskCliError(`Invalid status "${status}".`);
  }

  const task = findTaskById(database, id);
  if (task.status !== status) {
    task.status = status;
    task.updatedAt = normalizeNow(now);
  }

  return task;
}

function getTasks(database, filter = null) {
  if (filter === null) {
    return [...database.tasks];
  }

  if (!LIST_FILTERS.includes(filter)) {
    throw new TaskCliError(
      `Invalid status filter "${filter}". Use: todo, in-progress, done, not-done.`,
    );
  }

  if (filter === 'not-done') {
    return database.tasks.filter(
      (task) => task.status === 'todo' || task.status === 'in-progress',
    );
  }

  return database.tasks.filter((task) => task.status === filter);
}

module.exports = {
  addTask,
  deleteTask,
  findTaskById,
  getTasks,
  setTaskStatus,
  updateTask,
  validateDescription,
};
