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
  src/config.js    readConfig(): APP_ENV/GIT_COMMIT/APP_VERSION, tolak nilai ngawur
  src/app.js       createApp(): factory murni (tanpa listen, tanpa fs saat import)
  src/static.js    resolveStatic/readStatic + decodePath (400 untuk escape rusak)
  src/routes.js    router tabel (method + regex path)
  src/store.js     TodoStore in-memory + validasi
  src/index.js     start()/close(): bind port, suntik publicDir
  src/main.js      entry point proses (sinyal, listen)
  test/            unit (todo, config) + integrasi HTTP (api, static) — node:test
frontend/
  src/main.js      UI: render, form, toggle, hapus, health (tampilkan environment)
  src/logic.js     fungsi murni (validasi, sort, upsert)
  src/api.js       fetch wrapper + ApiError
  src/*.test.js    unit + UI test (Vitest/jsdom)
qa/smoke.mjs       QA E2E: 12 cek HTTP (lokal atau QA_BASE_URL ke deployment nyata)
deploy/            run-env.sh, verify.sh, assert-health.mjs
.github/workflows/ ci.yml (gate), cd.yml (dev/staging/production)
.github/actions/deploy/  composite action: pull, run, verifikasi kontrak health
docs/QA.md         test plan QC/QA + definition of done
CONTRIBUTING.md    alur branch, gate lokal, aturan test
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

Port lain (contoh 8123):

```bash
PORT=8123 npm start        # API + UI di http://localhost:8123
```

`npm start` menjalankan `backend/src/main.js`; entry point lama
`backend/src/server.js` sudah dihapus.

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

### CI — `ci.yml` (gate, semua branch)

```
push/PR ─┬─ lint ──────────────┐
         ├─ unit (backend) ────┤
         ├─ unit (frontend) ───┤
         ├─ coverage ──────────┼─> ci-gate
         └─ build ─> qa smoke ─┘
```

- `ci-gate` gagal kalau satu job upstream tidak `success` (termasuk di-skip),
  jadi branch protection cukup mensyaratkan job ini.
- Coverage: backend `--test-coverage-lines/branches/functions`, frontend lewat
  `thresholds` Vitest. Keduanya gagal keras saat di bawah ambang.

### CD — `cd.yml` (dev / staging / production)

| Branch / event | Environment | Alias image |
|---|---|---|
| `develop` | **dev** (otomatis) | `:dev` |
| `staging` | **staging** (otomatis) | `:staging` |
| `main` | **production** (otomatis, dijaga environment `production`) | `:latest` |
| tag `v*` | **production** | `:latest` |
| `workflow_dispatch` | pilihan manual | — |

```
resolve env ─> CI (workflow_call) ─> build & push :sha-<sha> (+ alias)
                                   ─> deploy: pull, run APP_ENV=<env>, verify health
                                   ─> QA smoke 11 cek ke container yang benar-benar jalan
```

- Satu image untuk semua environment; `APP_ENV` dibaca saat runtime sehingga
  image yang sama dipromosikan naik, bukan dibangun ulang per environment.
- Tag `:sha-<sha>` selalu immutable. Alias `:dev`/`:staging`/`:latest` digeser
  dengan `docker buildx imagetools create`, jadi rollback = menunjuk alias ke
  tag sha lama, tanpa rebuild.
- Deploy memverifikasi kontrak: `/api/health` harus melaporkan
  `environment=<target>` **dan** `commit` yang di-deploy. Salah satu beda = job merah.
- GitHub Environment `production`/`staging`/`dev` dipakai sebagai tempat required
  reviewer dan secrets per environment. Tambahkan required reviewer di
  *Settings → Environments → production* supaya deploy production menunggu approval.

## Konfigurasi runtime

| Variabel | Default | Arti |
|---|---|---|
| `PORT` | `3000` | Port HTTP |
| `APP_ENV` | `local` | `local\|dev\|staging\|production`; nilai lain → proses menolak start |
| `GIT_COMMIT` | `unknown` | SHA yang dilaporkan `/api/health` |
| `APP_VERSION` | `0.0.0` | Versi rilis |

`/api/health` → `{ status, environment, version, commit, todos }`. Itulah kontrak
yang dipakai `deploy/verify.sh` dan `qa/smoke.mjs`.

## CI/CD file map

| File | Role |
|---|---|
| `.github/workflows/ci.yml` | Gate: lint, unit, coverage, build, QA smoke (PR + reusable call) |
| `.github/workflows/cd.yml` | Environment router + image build + per-env deploy + smoke |
| `.github/actions/deploy/action.yml` | Composite: login GHCR, pull, run with `APP_ENV`, verify health contract |
| `deploy/run-env.sh` | Start the image for one env, wait for `/api/health` |
| `deploy/verify.sh` + `deploy/assert-health.mjs` | Assert health reports the expected env and SHA |
| `qa/smoke.mjs` | 11 HTTP checks; local mode spawns the built app, `QA_BASE_URL` tests a live deploy |

## Docker

```bash
docker build -t trycicd:local .
docker run -p 3000:3000 -e APP_ENV=dev -e GIT_COMMIT=$(git rev-parse --short HEAD) trycicd:local

# ketiga environment sekaligus: dev:3001, staging:3002, production:3003
docker compose up --build
```

Multi-stage: build frontend → prune dev deps → image runtime non-root dengan
`HEALTHCHECK` ke `/api/health`.

Skrip deploy yang dipakai CI juga bisa dijalankan lokal:

```bash
bash deploy/run-env.sh trycicd:local staging 3002   # tunggu healthy, cetak health JSON
bash deploy/verify.sh staging "$(git rev-parse --short HEAD)" 3002
```

## Catatan desain

- Tanpa framework/dependency runtime: satu-satunya dependency produksi adalah Node.
  Image kecil, build cepat, supply chain pendek.
- Router tabel: menambah endpoint = satu entri, bukan `if` bertingkat.
- `TodoStore` memberi id per instance supaya test tidak saling bergantung.
- Batas keras: body 16 KB, judul 120 karakter, static serving menolak `..`.
