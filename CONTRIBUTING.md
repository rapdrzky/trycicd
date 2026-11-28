# Kontribusi

## Alur

1. Branch dari `develop` (bukan `main`): `git switch -c feat/<singkat> develop`
2. Kerjakan + tulis test di commit yang sama
3. Pastikan gate lokal hijau (lihat di bawah)
4. Buka PR ke `develop`. Promosi ke `staging`/`main` dilakukan setelah PR hijau.

Environment: `develop` → dev, `staging` → staging, `main`/tag `v*` → production.
Jangan push langsung ke `staging` atau `main`.

## Gate lokal (wajib hijau sebelum PR)

```bash
npm ci
npm run lint
npm test
npm run coverage -w backend
npm run coverage -w frontend
npm run build
node qa/smoke.mjs
```

## Aturan test

| Skenario | Tempat |
|---|---|
| Logika murni (validasi, sort, upsert) | `frontend/src/logic.test.js`, `backend/test/todo.test.js` |
| Wiring HTTP (status, header, body invalid, static) | `backend/test/api.test.js` |
| Alur pengguna di UI | `frontend/src/main.test.js` |
| Sistem jadi (deployment nyata) | `qa/smoke.mjs` |

- Test harus deterministik: tanpa `sleep`, tanpa port tetap, tanpa state global.
- Jangan menurunkan threshold coverage untuk membuat test lulus.
- Bug baru → test regresi di commit perbaikan yang sama.

## Commit

Conventional commits: `feat(cd): ...`, `fix(api): ...`, `docs: ...`, `test: ...`.

## Kode

- Tanpa dependency runtime baru tanpa alasan kuat; backend sengaja `node:http` saja.
- `backend/src/app.js` adalah factory murni (tanpa `listen`, tanpa fs saat import).
  Entry point: `backend/src/main.js`. Jangan taruh logika di entry.
- Batas keras: body 16 KB, judul 120 karakter, static serving menolak `..`.