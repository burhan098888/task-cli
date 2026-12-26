# Task Tracker CLI

Project URL: [https://github.com/burhan098888/task-cli](https://github.com/burhan098888/task-cli)

Aplikasi command-line sederhana untuk mencatat tugas dengan status `todo`,
`in-progress`, atau `done`. Aplikasi ini hanya memakai modul bawaan Node.js
(`fs`, `path`, dan `process`) tanpa library eksternal.

## Kebutuhan

- Node.js 18 atau versi lebih baru
- npm (untuk mendaftarkan perintah `task-cli` secara global)

## Instalasi

Jalankan dari root folder proyek:

```bash
npm link
```

Perintah tersebut membuat tautan global sehingga `task-cli` dapat dipanggil
langsung. Tidak perlu `npm install` karena tidak ada dependency eksternal.

Periksa instalasi:

```bash
task-cli help
```

Tanpa `npm link`, aplikasi tetap bisa dijalankan dengan:

```bash
node bin/task-cli.js help
```

Untuk melepas tautan global:

```bash
npm unlink -g task-cli
```

## Lokasi Data

Data disimpan di file `tasks.json` pada folder tempat perintah dijalankan.
File dibuat otomatis bila belum ada. Setiap folder memiliki data sendiri.

Contoh: bila perintah dijalankan di folder `D:\proyek`, data berada di
`D:\proyek\tasks.json`.

## Perintah

```text
task-cli add "description"
task-cli update <id> "description"
task-cli delete <id>
task-cli mark-in-progress <id>
task-cli mark-done <id>
task-cli list
task-cli list todo
task-cli list in-progress
task-cli list done
task-cli list not-done
task-cli help
```

`list not-done` menampilkan tugas berstatus `todo` dan `in-progress`.
Tanpa argumen atau dengan argumen `help`, aplikasi menampilkan panduan.

### Menambah tugas

```bash
task-cli add "Buy groceries"
# Task added successfully (ID: 1)

task-cli add "Write README"
# Task added successfully (ID: 2)
```

Status awal selalu `todo`. ID baru tidak akan digunakan lagi walaupun tugas
lama sudah dihapus.

### Memperbarui deskripsi

```bash
task-cli update 1 "Buy groceries and cook dinner"
# Task updated successfully (ID: 1)
```

Waktu `updatedAt` berubah ketika deskripsi benar-benar berubah.

### Menandai sedang dikerjakan

```bash
task-cli mark-in-progress 1
# Task marked as in-progress (ID: 1)
```

### Menandai selesai

```bash
task-cli mark-done 2
# Task marked as done (ID: 2)
```

### Menghapus tugas

```bash
task-cli delete 2
# Task deleted successfully (ID: 2)
```

### Menampilkan semua tugas

```bash
task-cli list
# ID  STATUS       DESCRIPTION        CREATED AT                UPDATED AT
# 1   in-progress  Buy groceries      2026-12-25T09:00:00.000Z  2026-12-25T09:05:00.000Z
# 2   done         Write README       2026-12-25T09:10:00.000Z  2026-12-25T09:20:00.000Z
```

Jika belum ada tugas:

```text
No tasks found. Add one with: task-cli add "Your task"
```

### Menampilkan berdasarkan status

```bash
task-cli list todo
task-cli list in-progress
task-cli list done
task-cli list not-done
```

`list not-done` menampilkan semua tugas yang belum selesai. Jika filter tidak
menemukan tugas, aplikasi menampilkan pesan informatif dan keluar dengan kode
0.

## Format `tasks.json`

```json
{
  "nextId": 4,
  "tasks": [
    {
      "id": 1,
      "description": "Buy groceries",
      "status": "in-progress",
      "createdAt": "2026-12-25T09:00:00.000Z",
      "updatedAt": "2026-12-25T09:05:00.000Z"
    },
    {
      "id": 3,
      "description": "Write README",
      "status": "done",
      "createdAt": "2026-12-25T09:10:00.000Z",
      "updatedAt": "2026-12-25T09:20:00.000Z"
    }
  ]
}
```

Keterangan:

- `nextId` menyimpan ID berikutnya. Nilainya tetap bertambah setelah tugas
  dihapus, sehingga ID tidak dipakai ulang.
- `id` adalah bilangan bulat positif dan unik.
- `status` hanya boleh `todo`, `in-progress`, atau `done`.
- `createdAt` dan `updatedAt` memakai format ISO 8601.
- `updatedAt` diperbarui setiap kali deskripsi atau status berubah.

## Penanganan Error

Pesan error ditulis ke stderr tanpa stack trace, dan aplikasi keluar dengan
exit code 1. Contoh:

```text
Error: Invalid ID "abc": ID must be a positive integer.
Error: Task with ID 99 not found.
Error: Description cannot be empty.
Error: Invalid status filter "blocked". Use: todo, in-progress, done, not-done.
Error: Invalid arguments for "add". Usage: task-cli add "description"
Error: Unknown command "foo". Run "task-cli help" for usage.
```

Bila `tasks.json` rusak atau tidak dapat dibaca, aplikasi tidak menimpa file
tersebut. Perbaiki atau hapus file itu secara manual sebelum mencoba lagi.

File ditulis melalui file sementara lalu diganti dengan aman. Bila penulisan
gagal, file lama tetap dipertahankan.

## Pengujian

```bash
npm test
```

Pengujian memakai `node:test`. Setiap kasus membuat folder sementara sendiri,
menjalankan CLI di folder itu, lalu membersihkan folder tersebut. Pengujian
mencakup semua perintah, validasi argumen, filter status, ID yang tidak dipakai
ulang, data kosong, dan file rusak.

## Struktur Proyek

```text
.
├── bin/
│   └── task-cli.js        # Entry point dengan shebang
├── src/
│   ├── cli.js             # Parsing argumen, output, dan error handling
│   ├── constants.js       # Status dan filter yang valid
│   ├── errors.js          # Error yang aman ditampilkan
│   ├── storage.js         # Baca/tulis tasks.json dan validasi data
│   └── tasks.js           # Operasi add, list, update, delete, dan mark
├── test/
│   └── task-cli.test.js   # Pengujian integrasi node:test
├── package.json           # Konfigurasi bin: task-cli
├── .gitignore
└── README.md
```

`tasks.json` dibuat otomatis saat runtime dan tidak dimasukkan ke Git.
