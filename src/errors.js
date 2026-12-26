'use strict';

/**
 * Error yang aman ditampilkan ke pengguna.
 * Pesan dari kelas ini tidak pernah menyertakan stack trace.
 */
class TaskCliError extends Error {
  constructor(message) {
    super(message);
    this.name = 'TaskCliError';
  }
}

module.exports = { TaskCliError };
