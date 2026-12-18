# PRD — NgodingDenganAI

## 1. Overview

- **Masalah yang diselesaikan:** Saat membangun aplikasi dengan AI coding agent (OpenCode, Antigravity, Cursor, Claude Code), prompt yang langsung meminta kode dari ide mentah sering berujung pada fitur melebar, struktur kode berantakan, dan boros token karena tidak ada dokumen spesifikasi, urutan task, dan prompt serah terima yang terstruktur.
- **Tujuan utama aplikasi:**
  1. Mengubah ide aplikasi mentah menjadi **PRD 7 bagian** yang terstruktur melalui sesi klarifikasi pilihan ganda.
  2. Memecah PRD yang sudah disetujui menjadi **Roadmap per fase** dan **Task Kanban** yang dapat dilacak statusnya.
  3. Menyediakan tombol **Download `PRD.md`** dan **Modal Prompt Handoff ("Mulai Implementasi")** agar konteks proyek siap ditempel ke AI coding agent mana pun.
  4. Menyiapkan fondasi yang rapi untuk fase lanjutan (prototyping UI HTML *anti-slop*, multi-model chat ala AndalAI, dan prompt template/sync codebase).
- **Pengguna:**
  - **Builder / Developer pribadi** (pemilik akun utama) yang merencanakan dan mengeksekusi proyek web/app menggunakan AI coding agent.
- **Ukuran keberhasilan (high-level):**
  - 1 ide aplikasi baru dapat diolah dari prompt pertama → Q&A klarifikasi → PRD 7 bagian → Task Kanban → Prompt Handoff dalam satu workspace tanpa keluar dari aplikasi.
  - Revisi PRD lewat chat menyimpan versi baru tanpa menimpa versi sebelumnya.
  - Seluruh data proyek, chat, versi PRD, dan status task tersimpan permanen di PostgreSQL dan tetap utuh saat halaman di-refresh.

## 2. Requirements

- **Fungsional:**
  - Login/logout menggunakan **Better Auth (Google OAuth)**.
  - CRUD proyek pada halaman `/projects` (buat proyek dari ide mentah + pilih tech stack, lihat daftar proyek, buka workspace, hapus proyek).
  - Workspace dua kolom di `/projects/[id]`: kolom kiri untuk chat AI & kartu pertanyaan pilihan ganda (`qnaPayload`), kolom kanan untuk tab **PRD**, **Roadmap**, dan **Tasks**.
  - Generate dan revisi PRD 7 bagian secara berversi (`version = 1, 2, 3, ...`) melalui API OpenRouter.
  - Generate daftar task per fase dari PRD aktif dan ubah status task (`todo`, `in_progress`, `done`).
  - Ekspor file `PRD.md` dari versi PRD yang sedang dipilih dan modal **Mulai Implementasi** berisi prompt handoff lengkap (PRD + checklist task belum selesai + guardrails eksekusi) dengan tombol salin satu klik.
- **Non-fungsional:**
  - **Persistensi & Konsistensi:** Semua data disimpan di PostgreSQL (Neon) melalui Drizzle ORM; tidak ada state penting yang hanya hidup di `localStorage` atau mock data.
  - **Keamanan:** Semua API key (`OPENROUTER_API_KEY`, `BETTER_AUTH_SECRET`, `GOOGLE_CLIENT_SECRET`, `DATABASE_URL`) wajib berada di `.env.local` (server-only) dan dikecualikan lewat `.gitignore`.
  - **Kontrol Akses:** Setiap endpoint `/api/projects/**` dan `/api/tasks/**` wajib memeriksa sesi Better Auth (`401`) dan kepemilikan `userId` (`403`/`404`).
  - **UX Responsif:** Layout dua kolom nyaman di desktop dan tetap bisa dinavigasi di layar sempit, lengkap dengan state loading dan pesan error yang jelas.
  - **Kesiapan Deploy:** Build bersih (`npx tsc --noEmit` dan `npm run build` lolos) tanpa hardcode URL `localhost`.
- **Di luar cakupan (versi awal / MVP Prioritas 1):**
  - Sistem pembayaran, paket langganan, kuota/kredit (Midtrans, Meta Pixel/CAPI).
  - Hosting publik wildcard subdomain (seperti `*.desainpakeai.com`).
  - Editor kanvas anotasi komentar per elemen DOM UI.
  - Fitur komunitas publik (`/explore`, `/showcase`, `/tools` ranking).
  - Input suara (*voice-to-text*) serta halaman Coaching/Konsultasi.
  - Eksekusi kode otomatis atau sync langsung lewat daemon CLI lokal.

## 3. Core Features

### 3.1 Autentikasi & Dashboard Proyek (`/projects`)
- User masuk dengan akun Google melalui Better Auth.
- Tombol **Proyek Baru** membuka form ringkas berisi: judul proyek (opsional/auto-generate), ide aplikasi mentah (`rawIdea`), dan multi-pilih `techStack` (mis. Next.js, Drizzle ORM, PostgreSQL, Tailwind CSS, Better Auth).
- Daftar proyek menampilkan judul, tahap saat ini (`clarify`, `prd`, `tasks`, `ready`), dan waktu pembaruan terakhir.

### 3.2 Guided Planning & Q&A Klarifikasi (Kolom Kiri `/projects/[id]`)
- Saat proyek baru dibuat (`stage = clarify`), backend memanggil OpenRouter untuk menghasilkan 3–5 pertanyaan klarifikasi terstruktur dalam format JSON (`qnaPayload`).
- UI menampilkan pertanyaan sebagai kartu pilihan ganda interaktif (user dapat memilih opsi per pertanyaan atau mengetik jawaban bebas).
- Jawaban dikirim kembali ke `POST /api/projects/[id]/chat`, lalu AI mengunci scope atau langsung menawarkan generate PRD.

### 3.3 Generator & Revisi PRD 7 Bagian Berversi (Tab `PRD`)
- Saat user meminta generate PRD (atau menyetujui hasil klarifikasi), backend menyimpan dokumen Markdown 7 bagian (`Overview`, `Requirements`, `Core Features`, `User Flow`, `Architecture`, `Database Schema`, `Tech Stack`) ke `prd_documents` dengan `version = 1` dan `isCurrent = true`, lalu mengubah `projects.stage` ke `prd`.
- Setiap revisi PRD lewat chat (mis. "ganti database jadi PostgreSQL") menandai versi lama `isCurrent = false` dan membuat baris baru dengan `version + 1`, `isCurrent = true`, dan ringkasan perubahan (`changeSummary`).
- Tab **PRD** menampilkan dropdown pemilih versi untuk membandingkan atau mengunduh versi sebelumnya.

### 3.4 Roadmap & Task Kanban (Tab `Roadmap` & `Tasks`)
- Tombol **Generate Tasks** memanggil `POST /api/projects/[id]/tasks/generate` berdasarkan `prd_documents` aktif.
- Tab **Roadmap** menampilkan daftar task yang dikelompokkan berdasarkan `phase` (contoh: `Fase 1: Fondasi & Auth`, `Fase 2: Core Feature`, dst.).
- Tab **Tasks** menampilkan Kanban 3 kolom (**Belum mulai** / `todo`, **Dikerjakan** / `in_progress`, **Selesai** / `done`) dengan aksi pindah status yang langsung memanggil `PATCH /api/tasks/[taskId]`.

### 3.5 Export `PRD.md` & Modal Handoff "Mulai Implementasi"
- Tombol **Download `PRD.md`** mengunduh isi Markdown dari versi PRD yang sedang dipilih dengan format nama file `<project-slug>-prd-v<version>.md`.
- Tombol **Mulai Implementasi** membuka modal berisi prompt handoff berbahasa Inggris yang dirakit otomatis dari: `project.title`, `project.techStack`, `prd_documents.markdown` aktif, daftar `project_tasks` yang belum selesai (dikelompokkan per fase), serta aturan eksekusi bertahap.
- Tersedia tombol **Copy Prompt** dengan indikator visual berhasil disalin.

### 3.6 Fondasi Tahap Lanjutan (Prioritas 2 — Disiapkan setelah MVP)
- **Tab Desain (Main-page-first Anti-Slop):** Generator preview HTML/CSS di `iframe` dengan toggle `HP`/`Desktop` (memakai tabel baru `design_pages` di fase berikutnya).
- **Hybrid Model Routing & Komparasi (Ala AndalAI):** Pilihan `Auto` (routing model murah untuk klarifikasi vs frontier untuk PRD) dan bandingkan jawaban 2 model OpenRouter.
- **Katalog Starter Template & Sync Codebase:** Halaman link starter repo GitHub + prompt inspeksi codebase siap salin untuk OpenCode/Antigravity.

## 4. User Flow

### A. Login & Membuat Proyek Baru
1. User membuka aplikasi dan login menggunakan Google (Better Auth).
2. User masuk ke `/projects` dan mengklik **Proyek Baru**.
3. User mengisi ide aplikasi mentah dan memilih tech stack awal, lalu menyimpan.
4. Sistem menyimpan baris baru di `projects` (`stage = clarify`) dan mengarahkan user ke `/projects/[id]`.

### B. Klarifikasi Ide & Generate PRD
1. Sistem menampilkan kartu pertanyaan pilihan ganda hasil AI di kolom kiri.
2. User memilih jawaban yang diinginkan (atau menulis catatan tambahan) lalu mengirim.
3. Setelah kebutuhan cukup jelas, user menekan tombol/mengirim perintah untuk membuat PRD.
4. Sistem menghasilkan PRD 7 bagian, menyimpannya sebagai `v1` di `prd_documents`, dan menampilkannya di tab **PRD** kolom kanan.

### C. Revisi PRD & Pembuatan Task
1. User meminta perubahan lewat chat kolom kiri (misalnya menambah peran admin atau mengubah skema tabel).
2. Sistem membuat PRD versi baru (`v2`) tanpa menghapus `v1` dan menampilkan `v2` sebagai versi aktif.
3. User mengklik **Generate Tasks**; sistem memecah PRD aktif menjadi task per fase dan menampilkannya di tab **Roadmap** dan **Tasks**.
4. User memindahkan status task di Kanban seiring progres pengerjaan.

### D. Handoff ke AI Coding Agent
1. User menekan **Download `PRD.md`** jika ingin menyimpan dokumen ke root repositori proyek.
2. User menekan **Mulai Implementasi** untuk membuka modal prompt handoff.
3. User menekan **Copy Prompt**, lalu menempelkannya ke **OpenCode Desktop** atau **Antigravity** untuk mulai membangun aplikasi sesuai PRD dan daftar task.

## 5. Architecture

- **Gambaran sistem:** Aplikasi *full-stack* berbasis **Next.js App Router** dalam satu repositori, dengan pemisahan lapisan yang tegas antara UI, API route handler, service layer server-only, dan database PostgreSQL (Neon).
- **Lapisan utama:**
  - **Frontend (`src/app/`, `src/components/`):** Halaman `/projects`, `/projects/[id]`, rendering Markdown (`react-markdown` + `remark-gfm`), kartu Q&A interaktif, Kanban 3 kolom, dan modal handoff.
  - **API / Server (`src/app/api/`):** Endpoint RESTful JSON dengan validasi Zod dan kode status HTTP eksplisit (`200`, `400`, `401`, `404`, `500`).
  - **Services (`src/lib/services/`):** Logika bisnis server-only untuk orkestrasi prompt OpenRouter, manajemen versi PRD, pembuatan task, dan perakitan prompt handoff.
  - **Database (`src/db/`):** Koneksi PostgreSQL (Neon) + Drizzle ORM (`pg-core`) dengan relasi cascade.
  - **Auth (`src/lib/auth.ts`, `src/app/api/auth/[...all]/route.ts`):** Better Auth dengan Google OAuth dan adapter Drizzle.

## 6. Database Schema

Selain tabel bawaan Better Auth (`user`, `session`, `account`, `verification`), MVP membutuhkan 4 tabel inti berikut:

### Tabel `projects`
| Field | Tipe | Kegunaan |
|---|---|---|
| `id` | `uuid` (PK) | ID unik proyek (`defaultRandom()`). |
| `user_id` | `text` (FK) | Pemilik proyek, mengacu ke `user.id` Better Auth. |
| `title` | `text` | Nama proyek yang ditampilkan di dashboard & header. |
| `raw_idea` | `text` | Deskripsi ide mentah awal dari user. |
| `tech_stack` | `jsonb` | Array string tech stack terpilih (default `[]`). |
| `stage` | `text` (enum) | Tahap proyek: `clarify`, `prd`, `tasks`, atau `ready`. |
| `created_at` | `timestamp` | Waktu pembuatan proyek. |
| `updated_at` | `timestamp` | Waktu pembaruan terakhir proyek. |

### Tabel `project_messages`
| Field | Tipe | Kegunaan |
|---|---|---|
| `id` | `uuid` (PK) | ID unik pesan chat. |
| `project_id` | `uuid` (FK) | Relasi ke `projects.id` (`ON DELETE CASCADE`). |
| `role` | `text` (enum) | Pengirim: `user`, `assistant`, atau `system`. |
| `content` | `text` | Isi teks pesan chat. |
| `qna_payload` | `jsonb` | Data opsional kartu pertanyaan pilihan ganda & jawaban terpilih. |
| `model_used` | `text` | Nama model OpenRouter yang menghasilkan pesan. |
| `created_at` | `timestamp` | Urutan waktu pesan chat. |

### Tabel `prd_documents`
| Field | Tipe | Kegunaan |
|---|---|---|
| `id` | `uuid` (PK) | ID unik versi dokumen PRD. |
| `project_id` | `uuid` (FK) | Relasi ke `projects.id` (`ON DELETE CASCADE`). |
| `version` | `integer` | Nomor urut versi PRD (`1`, `2`, `3`, ...). |
| `markdown` | `text` | Isi lengkap dokumen PRD 7 bagian. |
| `change_summary` | `text` | Ringkasan perubahan dibandingkan versi sebelumnya. |
| `is_current` | `boolean` | Penanda versi PRD aktif yang menjadi acuan utama. |
| `created_at` | `timestamp` | Waktu pembuatan versi PRD. |

### Tabel `project_tasks`
| Field | Tipe | Kegunaan |
|---|---|---|
| `id` | `uuid` (PK) | ID unik task. |
| `project_id` | `uuid` (FK) | Relasi ke `projects.id` (`ON DELETE CASCADE`). |
| `phase` | `text` | Nama fase roadmap (mis. `Fase 1: Fondasi & Auth`). |
| `title` | `text` | Judul singkat task yang dapat dikerjakan. |
| `description` | `text` | Detail cakupan atau kriteria selesai task. |
| `status` | `text` (enum) | Status Kanban: `todo`, `in_progress`, atau `done`. |
| `order_index` | `integer` | Urutan tampil task di dalam fase/kolom. |
| `created_at` | `timestamp` | Waktu pembuatan task. |

**Catatan desain:**
- Semua foreign key `project_id` memakai `ON DELETE CASCADE` agar penghapusan proyek otomatis membersihkan pesan, versi PRD, dan task terkait.
- Setiap query ke tabel di atas wajib difilter berdasarkan kepemilikan `projects.user_id === session.user.id`.
- Indeks yang disarankan pada tahap produksi: `project_messages(project_id, created_at)`, `prd_documents(project_id, is_current)`, dan `project_tasks(project_id, phase, order_index)`.

## 7. Tech Stack

Aplikasi dibangun dengan stack full-stack modern yang ringan, ramah *AI coding*, dan bebas ketergantungan billing pihak ketiga di tahap MVP.

| Lapisan | Teknologi | Peran |
|---|---|---|
| Framework & UI | Next.js (App Router, TypeScript) + Tailwind CSS | Halaman web, layout 2 kolom, routing, dan API route handler. |
| Database & ORM | PostgreSQL (Neon) + Drizzle ORM (`pg-core`) | Penyimpanan relasional permanen dan query type-safe. |
| Autentikasi | Better Auth (Google OAuth) | Manajemen sesi login dan perlindungan akses pengguna. |
| AI Gateway | OpenRouter API | Akses fleksibel ke berbagai model AI (server-side only). |
| Validasi & Konten | Zod + `react-markdown` + `remark-gfm` + `lucide-react` | Validasi payload backend, render Markdown/tabel PRD, dan ikon UI. |

**Prinsip implementasi:**
- Jangan mengganti stack utama (Next.js, Drizzle ORM, PostgreSQL Neon, Better Auth, OpenRouter) di tengah jalan tanpa alasan teknis eksplisit.
- Semua pemanggilan AI API dan query database wajib dijalankan di sisi server (`src/lib/services/`), tidak pernah langsung dari komponen client.
- Utamakan fungsionalitas *core loop* MVP Prioritas 1 selesai dan lolos build sebelum menambah tabel atau fitur Prioritas 2 (`design_pages`, multi-model comparison).