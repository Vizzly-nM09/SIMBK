# 01. Engineering Roadmap & Setup Guide (SIMBK)

Dokumen ini memandu pengembangan SIMBK layaknya standar kerja *Software Engineering* di industri: dimulai dari *environment setup*, fondasi Backend + Database, perancangan alur (*flowchart*), implementasi REST API secara bertahap, pengembangan Frontend Next.js App Router, hingga persiapan *deployment*.

---

## Arsitektur Repository (Separated Clean Structure)
Agar mudah dikelola di Antigravity IDE tanpa kompleksitas monorepo tool (seperti Turborepo/Nx yang belum perlu), gunakan struktur 2 folder dalam 1 Git repository:

```text
simbk/
├── AGENTS.md
├── opencode.json
├── README.md
├── compose.yaml              # Podman compose untuk PostgreSQL local
├── docs/                     # Dokumentasi arsitektur, ERD, flowchart, design system
├── backend/                  # Express.js (TypeScript) + Sequelize + PostgreSQL REST API
│   ├── src/
│   │   ├── config/           # DB config (database.ts, sequelize.cjs), env validation (env.ts)
│   │   ├── database/
│   │   │   ├── migrations/   # Versioned SQL/Sequelize migrations (.cjs)
│   │   │   ├── models/       # Sequelize TS models (lookup/, master/, transactional/, associations.ts, index.ts)
│   │   │   └── seeders/      # Data awal Lookup Tables + Admin default (.cjs)
│   │   ├── middlewares/      # notFound, errorHandler, auth, rbac, validate, rateLimiter
│   │   ├── modules/          # Feature-based modules (health, auth, students, cases, sessions, etc.)
│   │   │   └── cases/
│   │   │       ├── cases.routes.ts
│   │   │       ├── cases.controller.ts
│   │   │       ├── cases.service.ts
│   │   │       └── cases.validation.ts
│   │   ├── types/            # Shared backend TypeScript types
│   │   ├── utils/            # appError, apiResponse, logger, dateHelper
│   │   ├── app.ts            # Express app setup (tanpa listen, agar mudah dites)
│   │   └── server.ts         # Entry point + graceful shutdown
│   ├── .env.example
│   ├── .sequelizerc
│   ├── tsconfig.json
│   └── package.json
└── frontend/                 # Next.js 16 (App Router, TS, Tailwind v4) — Base Template
    ├── public/
    ├── src/
    │   ├── app/              # App Router pages, layouts, loading, error
    │   ├── components/       # UI primitives (shadcn/ui + Radix UI) & domain components
    │   ├── constants/        # Route paths, status badge maps, static config
    │   ├── contexts/         # React Context (misal: AuthContext)
    │   ├── hooks/            # Custom hooks (TanStack Query hooks, useDebounce, dll.)
    │   ├── lib/              # API client (fetch wrapper + credentials), cn(), zod schemas
    │   ├── middlewares/      # Modular route guard helpers (auth & role guard)
    │   ├── service/          # API service layer per domain (auth.service.ts, case.service.ts)
    │   ├── store/            # Client/UI state murni via Zustand (sidebar, modal global)
    │   ├── styles/           # Global CSS & Tailwind v4 CSS-first tokens (@theme)
    │   ├── types/            # TypeScript interfaces selaras dengan API contract
    │   ├── utils/            # Helper murni (formatDate via date-fns, formatCaseNumber)
    │   └── proxy.ts          # Next.js 16 request proxy (pengganti middleware.ts)
    ├── components.json
    ├── eslint.config.mjs
    ├── next.config.ts
    ├── postcss.config.mjs
    ├── tsconfig.json
    └── package.json
```

> **Kenapa `modules/` (feature-based) di backend?**
> Pada proyek dengan 21 tabel, folder terpisah berdasarkan jenis file membuatmu bolak-balik mencari file terkait satu fitur. Dengan `modules/`, semua hal tentang `cases` berada di satu tempat. Ini konsep dasar **Modular Monolith**.

---

## Fase 0: Setup Local Environment (Linux Mint 22.3 + Podman + Beekeeper)

### 1. Menjalankan PostgreSQL via Podman
Buat volume permanen dan jalankan container PostgreSQL 16 (terisolasi khusus untuk SIMBK, tidak auto-start saat boot):
```bash
podman volume create simbk_pgdata

podman run -d \
  --name simbk-postgres \
  -e POSTGRES_USER=simbk_admin \
  -e POSTGRES_PASSWORD=simbk_dev_pass \
  -e POSTGRES_DB=simbk_db \
  -e TZ=Asia/Jakarta \
  -p 127.0.0.1:5432:5432 \
  -v simbk_pgdata:/var/lib/postgresql/data \
  docker.io/library/postgres:16-alpine
```

### 2. Koneksi di Beekeeper Studio
Buka Beekeeper Studio -> New Connection -> **PostgreSQL**:
- **Host:** `127.0.0.1`
- **Port:** `5432`
- **User:** `simbk_admin`
- **Password:** `simbk_dev_pass`
- **Default Database:** `simbk_db`
- **Enable SSL:** Nonaktif (*Unchecked*)
- Test connection & Save sebagai `SIMBK Local (Postgres)`.

---

## Fase 1: Fondasi Backend & Database (Fokus Utama Pertama)

### Langkah 1.1 — Bootstrap Express (TypeScript) + Sequelize
Di dalam folder `backend/`:
1. `npm init -y` dengan `"type": "module"`, TypeScript strict (`module: "NodeNext"`, `moduleResolution: "NodeNext"`), dan `engines.node >= 22.12.0`.
2. Instal dependensi inti secara bertahap sesuai prinsip YAGNI (jangan pasang sebelum dipakai):
   - **Foundation (Fase 1):** `express`, `cors`, `helmet`, `dotenv`, `pg`, `pg-hstore`, `sequelize`, `zod` | Dev: `typescript`, `tsx`, `sequelize-cli`, `@types/express`, `@types/cors`, `@types/node`.
   - **Ditambahkan saat Slice terkait (Fase 3 / Hardening):** `bcryptjs` (atau `argon2`), `jsonwebtoken`, `cookie-parser` (Slice 1 Auth); `pino`, `pino-http`, `express-rate-limit`, serta tooling lint/test saat memasuki tahap terkait.
3. Setup validasi Environment Variables di `src/config/env.ts` menggunakan Zod. **Aturan Senior:** aplikasi wajib langsung *crash* saat startup jika variabel aktif tidak valid (*Fail Fast*): `DATABASE_URL`, `PORT`, `CORS_ORIGIN`, `HOST`, `TRUST_PROXY` pada Fase 1, lalu ditambah `JWT_*` saat masuk Slice 1 (Auth).

### Langkah 1.2 — Konfigurasi Sequelize Khusus Aturan SIMBK
Set global `define` options di instance Sequelize (`src/config/database.ts`):
- `underscored: true`
- `timestamps: true`
- `paranoid: true` (otomatis aktifkan *soft delete* pada `destroy()` dan filter `WHERE delete_at IS NULL` pada `findAll()`)
- `createdAt: 'create_at'`
- `updatedAt: 'update_at'`
- `deletedAt: 'delete_at'`

### Langkah 1.3 — Migrasi & Seeding 21 Tabel
Urutan pembuatan migration **wajib** mengikuti ketergantungan *Foreign Key*:
1. **Batch 1 (9 Lookup Tables):** `roles`, `genders`, `academic_years`, `counseling_categories`, `case_statuses`, `case_priorities`, `referral_sources`, `counseling_methods`, `session_outcomes`.
2. **Batch 2 (5 Master Tables):** `users`, `teachers`, `students`, `classrooms`, `student_class_histories`.
3. **Batch 3 (7 Transactional Tables):** `counseling_cases`, `counseling_appointments`, `counseling_sessions`, `counseling_notes`, `counseling_followups`, `counseling_attachments`, `notifications`.
4. **Seeder Awal:** Isi semua 9 Lookup Tables (misal Roles: `ADMIN`, `COUNSELOR`, `HOMEROOM_TEACHER`, `STUDENT`) + 1 akun Super Admin awal.
5. **Verifikasi di Beekeeper Studio:** Periksa semua 21 tabel, tipe kolom, FK constraint, dan indeks.

---

## Fase 2: Validasi Flowchart & API Contract Design
*Dilakukan tepat setelah 21 tabel berdiri di PostgreSQL.*
1. Tinjau ulang *flowchart* proses bisnis di `docs/02-database-and-flowchart.md`.
2. Tetapkan **REST API Contract Standard**:
   - Base URL: `/api/v1/...`
   - Standar HTTP Status: `200 OK`, `201 Created`, `204 No Content`, `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `409 Conflict`, `422 Unprocessable Entity`, `429 Too Many Requests`.
   - Format Respons Konsisten:
     ```json
     {
       "success": true,
       "message": "Cases retrieved successfully",
       "data": [],
       "meta": { "page": 1, "limit": 20, "total": 142, "totalPages": 8 }
     }
     ```
   - Format Error Konsisten:
     ```json
     {
       "success": false,
       "error": {
         "code": "VALIDATION_ERROR",
         "message": "Input tidak valid",
         "details": [{ "field": "student_id", "message": "Required" }]
       }
     }
     ```

---

## Fase 3: Implementasi REST API Secara Bertahap (Vertical Slices)
Kerjakan modul secara berurutan (selesaikan Route -> Validation -> Controller -> Service -> Uji via curl/Insomnia/Bruno sebelum lanjut):

1. **Slice 1 — Auth & RBAC:** `POST /api/v1/auth/login`, `/refresh`, `/logout`, `GET /me`. Access Token (15m) + Refresh Token (`HttpOnly` Cookie, 7d). Middleware `requireAuth` & `requireRole`.
2. **Slice 2 — Master Data & Reference Management:** CRUD Lookup Tables, `teachers`, `students`, `classrooms`, `student_class_histories`.
3. **Slice 3 — Core BK (`counseling_cases`):** Auto-generate `case_number`, filter + pagination + search, transisi status terkontrol.
4. **Slice 4 — Penjadwalan (`counseling_appointments`):** Validasi bentrok jadwal (*overlap check*) + trigger `notifications`.
5. **Slice 5 — Sesi, Catatan Rahasia, Tindak Lanjut & Lampiran:** `counseling_sessions`, `counseling_notes` (proteksi ketat `is_confidential`), `counseling_followups`, `counseling_attachments`.
6. **Slice 6 — Dashboard Summary & Laporan:** Query agregasi statistik kasus & jadwal.

---

## Fase 4: Pengembangan Frontend (Next.js 16 App Router)

### 1. Frontend Tech Stack & Pembagian Peran
| Kategori | Teknologi | Aturan Pemakaian di SIMBK |
| :--- | :--- | :--- |
| **Framework & Bahasa** | Next.js 16 (App Router) + TypeScript | Menggunakan base template `base_template-nextjs-16`. Gunakan `src/proxy.ts` untuk *route guard* (pengganti `middleware.ts` yang *deprecated* di Next.js 16). |
| **Styling** | Tailwind CSS v4 | Konfigurasi *CSS-first* (`@import "tailwindcss";` & `@theme`) di `src/styles/` sesuai token di `docs/03-design-system-and-mockup.md`. |
| **UI Components & Icons** | Radix UI (via shadcn/ui) + Lucide React | Gunakan komponen primitif Radix melalui `components.json` dan ikon konsisten dari `lucide-react`. |
| **Authentication** | **Express Backend Auth (`HttpOnly` Cookie)** | **Tanpa NextAuth.js** agar tidak terjadi *double auth layer*. Frontend memanggil `/api/v1/auth/*` dengan `credentials: 'include'` dan mengecek sesi via `GET /api/v1/auth/me`. |
| **Server State** | TanStack Query v5 (`@tanstack/react-query`) | Wajib untuk semua data dari Express REST API (caching, loading/error state, *invalidation* setelah mutasi CRUD). |
| **Client / UI State** | Zustand v5 (`zustand`) | **Khusus state UI murni** (sidebar *collapse*, modal global, preferensi tampilan). **Dilarang** menyimpan data API/server ke Zustand. |
| **Forms & Validation** | React Hook Form v7 + Zod v4 + `@hookform/resolvers` | Wajib untuk semua form SIMBK (siswa, kasus, jadwal, sesi, catatan rahasia) agar validasi *client-side* konsisten dengan aturan backend. |
| **Charts** | Chart.js (`react-chartjs-2` v6) | Khusus komponen client (`"use client"`) untuk grafik statistik kasus dan perkembangan di Dashboard & Laporan. |
| **Utilities & Feedback** | `date-fns` + `sonner` | `date-fns` untuk format tanggal/jam lokal Indonesia; `sonner` untuk *toast notification* aksi CRUD. |
| **Data Table (Opsional)** | TanStack Table (`@tanstack/react-table`) | Hanya dipasang jika halaman butuh *sorting*, multi-filter, dan *pagination* kompleks (misal daftar Kasus & Siswa). |

### 2. Pemetaan Tanggung Jawab Folder (`frontend/src/`)
- `src/service/`: Fungsi `fetch` murni ke Express backend (`auth.service.ts`, `cases.service.ts`, `appointments.service.ts`) memakai wrapper dari `src/lib/`.
- `src/hooks/`: Custom hooks pembungkus TanStack Query (`useCases`, `useCreateCase`, `useAppointments`) agar komponen di `src/app/` tetap bersih.
- `src/types/`: Interface request/response TypeScript yang 1:1 dengan API contract backend.
- `src/proxy.ts` & `src/middlewares/`: Proteksi route `/dashboard/*` dan `/student/*` berdasarkan cookie sesi & role.
- `src/constants/`: Daftar route, mapping warna badge status/prioritas, dan opsi statis.
- `src/store/`: Store Zustand untuk state UI ringan.

### 3. Urutan Pembuatan Halaman
1. Login Page + Role-based redirect (`/dashboard` untuk Admin/Guru BK, `/student` untuk Siswa).
2. App Shell (Sidebar navigasi, Topbar dengan lonceng Notifikasi, Breadcrumb).
3. Dashboard Overview (Ringkasan KPI, grafik Chart.js, Jadwal Hari Ini, Kasus Prioritas Tinggi).
4. Master Data (Siswa + Riwayat Kelas, Guru BK, Kelas, Tahun Ajaran, Lookup Tables).
5. Manajemen Kasus (List + Filter + Detail Kasus berbentuk *Case Workspace* dengan tab: Ringkasan, Sesi Konseling, Catatan Rahasia, Tindak Lanjut, Lampiran).
6. Kalender & Daftar Janji Temu (*Appointments*).
7. Portal Siswa (`/student`).

---

## Fase 5: Testing, Hardening & Production Readiness
- Tulis *Integration Tests* (Vitest/Jest + Supertest) minimal untuk flow kritikal: Auth, RBAC catatan rahasia, deteksi jadwal bentrok, dan soft-delete.
- Siapkan Containerfile (`Dockerfile`) multi-stage untuk backend & frontend, lalu uji jalan penuh menggunakan `podman compose` di belakang Reverse Proxy (Nginx/Caddy).