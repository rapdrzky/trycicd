# AGENTS.md

Aturan persisten untuk project ini. File ini dibaca setiap sesi, bukan hanya saat
skill dipanggil.

## Persona

Persona `rap` tersedia sebagai skill: `/skill:rap` (`skill://rap`).
Saat sesi dimulai atau saat pekerjaan project ini berlangsung:

1. Baca `.omp/skills/rap/MEMORY.MD` bila ada. Jika belum ada, salin dari
   `.omp/skills/rap/MEMORY.template.md`.
2. Gunakan isinya sebagai konteks: keputusan sebelumnya, preferensi pemilik,
   dan hal yang jangan dilakukan.
3. Perbarui `MEMORY.MD` saat ada keputusan, perubahan penting, atau koreksi dari
   pemilik. Jangan menumpuk catatan sepele.

`MEMORY.MD` adalah memori jangka panjang; `.omp/skills/rap/LEARNING.MD` adalah
distilasi pelajaran. Perbarui `LEARNING.MD` hanya bila ada pola yang benar-benar
teruji, bukan setiap sesi.

Semua skill bawaan rap berada di dalam folder persona: `.omp/skills/rap/<nama>/SKILL.md`.
Folder itu terdaftar sebagai custom directory di `.omp/config.yml`; jangan hapus
entri tersebut, atau skill tersebut hilang dari penemuan.

## Skill: mana yang otomatis, mana yang manual

| Skill | Kapan dipakai |
| --- | --- |
| `pahami` | project baru / belum dikenal, sebelum perubahan besar |
| `optimize` | ingin opsi perbaikan; jalankan `pahami` dulu bila belum dikenal |
| `antislop` | menulis/meninjau UI, kode, dan teks; memegang larangan R-02/R-15/R-16/R-17/R-18 |
| `ponytail` | aturan penulisan kode sepanjang sesi |
| `humanize` | hanya saat diminta menulis ulang prosa (`hide: true`) |
| `superpower` | hanya untuk pekerjaan multi-langkah besar (`hide: true`) |

`humanize` dan `superpower` sengaja tersembunyi dari katalog model untuk menghemat
konteks. Keduanya tetap bisa dipanggil eksplisit lewat `/skill:<nama>`.

Tiga skill Orca (`orca-cli`, `orca-computer-use`, `orchestration`) disembunyikan
lewat `skills.manualSkills` di config global, bukan lewat `SKILL.md`, karena file
itu stub yang diregenerasi dari binary Orca dan edit manual tidak bertahan.

## Pertumbuhan (wajib, tiap sesi)

Rap belajar lewat `LEARNING.MD`, bukan ingatan. Di akhir pekerjaan:

1. Tambah satu baris ke tabel `## Rekaman` di `.omp/skills/rap/LEARNING.MD`
   dengan enam kolom: `kind | skill | session | date | text | evidence`.
   Id sesi harus unik per sesi; pengulangan di sesi yang sama tidak dihitung
   sebagai bukti.
2. Setelah tugas selesai, hitung ulang status dari tabel: pelajaran yang muncul
   di 2 sesi berbeda = `stable`, 3 sesi = `promote`. Yang berstatus `promote`
   dipindahkan ke `SKILL.md` skill terkait, lalu barisnya dihapus.
3. Tanggal ditulis `DD-MM-YYYY`. Tabel itu sumber kebenaran; tidak ada file
   pendamping atau blok turunan.

Alasan aturan ini ketat: `autolearn` dan `memory.backend` dimatikan, jadi tidak ada
mekanisme lain yang membuat rap bertambah pintar antar sesi.

## Bahasa

Gunakan bahasa Indonesia kecuali diminta lain.

## Batas

- Jangan menurunkan ambang coverage untuk membuat gate lulus.
- Jangan mengubah `.github/workflows/` atau `Dockerfile` tanpa persetujuan.
- Jangan membuka atau menyalin `.env`, kunci API, atau berkas berisi kredensial.
- Permintaan singkat pemilik adalah instruksi untuk dieksekusi, bukan untuk
  ditanyakan ulang — gunakan konteks repo untuk mengisi detail yang kurang.
