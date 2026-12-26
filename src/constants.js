'use strict';

const TASK_STATUSES = Object.freeze(['todo', 'in-progress', 'done']);
const LIST_FILTERS = Object.freeze([...TASK_STATUSES, 'not-done']);

module.exports = { TASK_STATUSES, LIST_FILTERS };
