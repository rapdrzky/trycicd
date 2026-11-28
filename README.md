# TryCI/CD

[![CI](https://github.com/rapdrzky/trycicd/actions/workflows/ci.yml/badge.svg)](https://github.com/rapdrzky/trycicd/actions/workflows/ci.yml)

Aplikasi todo kecil (frontend + backend) yang dipakai sebagai bahan uji pipeline
**GitHub Actions**: lint → unit test → coverage gate → build → QA smoke → image.

Tujuannya bukan fiturnya, tapi alur CI/CD-nya yang bisa dibaca, dijalankan, dan
dibuktikan hijau.

- Repo: <https://github.com/rapdrzky/trycicd>
- Actions: <https://github.com/rapdrzky/trycicd/actions>
- Image: `ghcr.io/rapdrzky/trycicd:latest` (juga `sha-<sha>`, `v*`)

## Stack

| Bagian | Teknologi |
|--------|-----------|
| Frontend | Vite 6 + JS vanilla (tanpa framework), CSS native |
| Backend | Node 22 `http` (tanpa Express), ES modules |
| Test backend | `node:test` + `node:assert/strict` |
| Test frontend | Vitest + jsdom |
| Lint | ESLint 9 flat config |
| CI/CD | GitHub Actions, GHCR, Docker multi-stage |

## Struktur

```
backend/
  src/server.js    HTTP server + static file serving
  src/routes.js    router tabel (method + regex path)
  src/store.js     TodoStore in-memory + validasi
  test/            unit test (node:test)
frontend/
  src/main.js      UI: render, form, toggle, hapus, health
  src/logic.js     fungsi murni (validasi, sort, upsert)
  src/api.js       fetch wrapper + ApiError
  src/*.test.js    unit + UI test (Vitest/jsdom)
qa/smoke.mjs       QA E2E: spawn server, 10 cek HTTP
.github/workflows/ ci.yml (gate), release.yml (image GHCR)
docs/QA.md         test plan QC/QA + definition of done
```

## Menjalankan lokal

```bash
npm ci
npm test            # backend (node:test) + frontend (vitest)
npm run lint
npm run build       # frontend/dist
npm start           # http://localhost:3000 (API + UI dari dist)
node qa/smoke.mjs   # QA E2E, butuh dist hasil build
```

Mode dev dua terminal:

```bash
npm run dev -w backend     # :3000
npm run dev -w frontend    # :5173, proxy /api → :3000
```

## API

| Method | Path | Sukses | Error |
|--------|------|--------|-------|
| GET | `/api/health` | 200 `{status,todos}` | — |
| GET | `/api/todos` | 200 `Todo[]` | — |
| POST | `/api/todos` | 201 `Todo` | 400 judul invalid, 413 body > 16 KB |
| PATCH | `/api/todos/:id` | 200 `Todo` | 400, 404 |
| DELETE | `/api/todos/:id` | 204 | 404 |

`Todo = { id, title, done, createdAt }`. Penyimpanan in-memory: restart = data kosong.

## Pipeline

```
push/PR ─┬─ lint ──────────────┐
         ├─ unit (backend) ────┤
         ├─ unit (frontend) ───┤
         ├─ coverage ──────────┼─> ci-gate
         └─ build ─> qa smoke ─┘
main ─> verify (ci.yml) ─> build-image ─> ghcr.io/<repo>:latest, sha-<sha>, v*
```

- `ci.yml` — gate wajib; `ci-gate` gagal kalau satu job upstream tidak `success`
  (termasuk kalau di-skip), jadi branch protection cukup mensyaratkan job ini.
- `release.yml` — memanggil `ci.yml` lewat `workflow_call`; tidak ada jalan pintas
  publish image tanpa lint + test.
- Coverage: backend `--test-coverage-lines/branches/functions`, frontend lewat
  `thresholds` Vitest. Keduanya gagal keras saat di bawah ambang.

Tambahkan branch protection untuk `main`: wajib PR + status check `CI gate`.

## Docker

```bash
docker build -t trycicd .
docker run -p 3000:3000 trycicd
# atau
docker compose up --build
```

Multi-stage: build frontend → prune dev deps → image runtime non-root dengan
`HEALTHCHECK` ke `/api/health`.

## Catatan desain

- Tanpa framework/dependency runtime: satu-satunya dependency produksi adalah Node.
  Image kecil, build cepat, supply chain pendek.
- Router tabel: menambah endpoint = satu entri, bukan `if` bertingkat.
- `TodoStore` memberi id per instance supaya test tidak saling bergantung.
- Batas keras: body 16 KB, judul 120 karakter, static serving menolak `..`.
