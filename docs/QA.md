# QA / QC — TryCI/CD

Dokumen ini adalah test plan + definisi "done" untuk pipeline. Semua butir di sini
dieksekusi otomatis di GitHub Actions (job `lint`, `unit`, `coverage`, `build`, `qa`,
`ci-gate`), kecuali bagian *Manual / exploratory*.

## 1. Quality Control (verifikasi implementasi)

| ID | Area | Skenario | Otomatis di |
|----|------|----------|-------------|
| QC-01 | Validasi | `title` kosong / spasi saja → 400 | `backend/test/todo.test.js`, `qa/smoke.mjs` |
| QC-02 | Validasi | `title` > 120 karakter → 400 | `backend/test/todo.test.js` |
| QC-03 | Validasi | `done` bukan boolean → 400 | `backend/test/todo.test.js` |
| QC-04 | CRUD | `POST /api/todos` → 201 dan item masuk list | backend unit + QA smoke |
| QC-05 | CRUD | `PATCH /api/todos/:id` ubah `done` | backend unit + QA smoke |
| QC-06 | CRUD | `DELETE /api/todos/:id` → 204, delete kedua → 404 | backend unit + QA smoke |
| QC-07 | Routing | Method salah di path valid → 405 | backend unit + QA smoke |
| QC-08 | Routing | Path API tak dikenal → 404 | backend unit + QA smoke |
| QC-09 | Keamanan | Path traversal `/../package.json` tidak melayani file | `qa/smoke.mjs` |
| QC-10 | Keamanan | Body > 16 KB → 413, JSON rusak → 400 | `backend/test/api.test.js` |
| QC-10b | Keamanan | Escape `%` rusak → 400 (bukan 500/404) | `backend/test/api.test.js`, `static.test.js` |
| QC-10c | Kontrak | Bentuk `Todo` (`id`, `title`, `done`, `createdAt`) valid | `qa/smoke.mjs` |
| QC-11 | Frontend | Submit valid → POST + input dibersihkan | `frontend/src/main.test.js` |
| QC-12 | Frontend | Submit kosong → pesan validasi, tanpa request | `frontend/src/main.test.js` |
| QC-13 | Frontend | Error API tampil sebagai pesan, badge jadi `error` | `frontend/src/main.test.js` |
| QC-14 | Frontend | Urutan render: belum selesai dulu, id terbesar dulu | `frontend/src/logic.test.js` |
| QC-15 | Frontend | Toggle & hapus memperbarui UI setelah server konfirmasi | `frontend/src/main.test.js` |
| QC-16 | API client | 204 → `null`; error → `ApiError` dengan status | `frontend/src/api.test.js` |

## 2. Quality Assurance (proses & gate)

| Gate | Kriteria lulus | Job |
|------|----------------|-----|
| Lint | ESLint tanpa error | `lint` |
| Unit | Semua test backend & frontend hijau (matrix per workspace) | `unit` |
| Coverage | Backend ≥ 90% line / 85% branch / 90% function; frontend ≥ 90/85/90/90 | `coverage` |
| Build | `vite build` sukses, artefak `frontend/dist` terunggah | `build` |
| QA E2E | 11 smoke check terhadap server hasil build lulus | `qa` |
| Gate akhir | Kelima job di atas `success` | `ci-gate` |
| Deploy contract | `/api/health` melaporkan `environment` dan `commit` yang di-deploy | `cd.yml` → `deploy` |
| Post-deploy smoke | 11 check yang sama dijalankan ke container hasil deploy | `cd.yml` → `deploy` |

Artefak yang disimpan 7 hari: `frontend-dist`, `frontend-coverage`, `qa-report`.

Urutan environment dan pemicunya:

| Environment | Pemicu | Verifikasi |
|---|---|---|
| dev | push ke `develop` | deploy contract + 11 smoke check |
| staging | push ke `staging` | deploy contract + 11 smoke check |
| production | push ke `main` / tag `v*` (bisa diberi required reviewer) | deploy contract + 11 smoke check |

Promosi memakai satu image yang sama: `:sha-<sha>` dibangun sekali, lalu alias
`:dev` → `:staging` → `:latest` digeser. Rollback = geser alias ke sha lama.

## 3. Manual / exploratory (belum diotomasi)

- Keyboard-only: Tab ke input → submit → toggle → hapus.
- Zoom 200% dan viewport 375 px: tidak ada overflow horizontal.
- Klik badge `health` saat backend mati → pesan error jelas, UI tidak blank.
- Refresh halaman setelah CRUD: state konsisten dengan server.

## 4. Definition of Done

1. `npm run lint && npm test && npm run build && node qa/smoke.mjs` hijau di lokal.
2. PR ke `develop`/`staging`/`main` → seluruh job CI hijau dan `ci-gate` sukses.
3. Merge ke `develop` → deploy **dev**, kontrak health cocok, 11 smoke check lulus.
4. Promosi ke `staging` → deploy **staging**, image `:staging` menunjuk sha yang sama.
5. Merge ke `main` → deploy **production** (approval bila reviewer diaktifkan),
   `:latest` menunjuk sha tersebut, smoke pasca-deploy lulus.
6. Bug ditemukan setelah merge → tambahkan test regresi di commit perbaikan,
   lalu ulangi promosi dev → staging → production.
