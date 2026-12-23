# 05. REST API Contract, RBAC Policy & Business Rules (SIMBK)

Dokumen ini adalah **Single Source of Truth** untuk seluruh kontrak REST API antara **Backend (Express.js + TypeScript + Sequelize)** pada Fase 3 dan **Frontend (Next.js 16 App Router + TanStack Query + Zod)** pada Fase 4.

Seluruh nama tabel, kolom, status, dan role pada kontrak ini diselaraskan 1:1 dengan [simbk_postgresql_schema.sql](./Database-Schema/simbk_postgresql_schema.sql), [02-database-and-flowchart.md](./02-database-and-flowchart.md), dan 21 model di `backend/src/database/models/` *(ditambah 1 tabel teknis planned `refresh_tokens` yang akan dimigrasi pada Fase 3 — Slice 1)*.

---

## 1. Global API Conventions

### 1.1 Base URL & Content-Type
- **Base URL:** `/api/v1`
- **Request / Response Format:** `application/json` (kecuali upload berkas lampiran menggunakan `multipart/form-data` dan download berkas mengembalikan binary stream).
- **CORS & Cookies:** `credentials: true` wajib aktif pada client (`fetch(..., { credentials: 'include' })`) untuk pengiriman `HttpOnly` refresh cookie.

### 1.2 Standard Response Envelope
Selaras dengan `backend/src/utils/apiResponse.ts` dan `backend/src/middlewares/errorHandler.ts`:

**Success Response (`200 OK`, `201 Created`):**
```json
{
  "success": true,
  "message": "Cases retrieved successfully",
  "data": [],
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 142,
    "totalPages": 8
  }
}
```
*(Field `meta` hanya disertakan pada endpoint daftar ber-pagination.)*

**Error Response (`4xx` / `5xx`, tanpa stack trace di semua environment):**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Input tidak valid",
    "details": [
      { "field": "student_id", "message": "Required" }
    ]
  }
}
```

### 1.3 Data Type Conventions (JSON Contract)
- **Primary Key & Foreign Key (`BIGINT`):** selalu bertipe `string` (contoh: `"12"`), selaras dengan driver `pg` dan model TypeScript.
- **Tanggal (`DATE`):** format `YYYY-MM-DD` (contoh: `"2026-12-23"`).
- **Waktu (`TIME`):** format `HH:mm` atau `HH:mm:ss` (24 jam, WIB / `Asia/Jakarta`).
- **Timestamp (`TIMESTAMPTZ`):** ISO 8601 UTC string (contoh: `"2026-12-23T07:30:00.000Z"`).
- **Field Naming:** `snake_case` 1:1 dengan kolom database (`student_id`, `case_number`, `is_confidential`, `create_at`, `update_at`).

### 1.4 Pagination, Search & Sorting Standard
Seluruh endpoint list mendukung query parameter standar:
- `page`: integer positif (default `1`)
- `limit`: integer `1..100` (default `20`, `maxLimit = 100`)
- `search`: string opsional (di-trim, pencarian `ILIKE` terbatas pada kolom yang di-whitelist per resource)
- `sort`: format `field:asc` atau `field:desc` (wajib whitelist kolom per resource; default `create_at:desc`)

### 1.5 Standard Error Code Catalog

| HTTP Status | `error.code` | Penggunaan |
| :---: | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Payload / query / params gagal validasi Zod |
| `400` | `INVALID_JSON` | Body JSON rusak / tidak bisa di-parse |
| `401` | `UNAUTHORIZED` | Token tidak ada, tidak valid, atau akun non-aktif (`is_active = false`) |
| `401` | `TOKEN_EXPIRED` | **Access token** kedaluwarsa (sinyal bagi frontend memanggil `POST /api/v1/auth/refresh`) |
| `401` | `REFRESH_TOKEN_EXPIRED` | **Refresh token** kedaluwarsa (cookie dihapus server; frontend langsung redirect ke `/login` tanpa retry refresh) |
| `401` | `TOKEN_ROTATED` | Refresh token lama baru saja dirotasi dalam *grace window* 10 detik (retry paralel; sesi tidak dicabut) |
| `401` | `TOKEN_REUSE_DETECTED` | Refresh token yang sudah dicabut / dirotasi di luar *grace window* dipakai ulang (seluruh family dicabut) |
| `403` | `FORBIDDEN` | Role tidak berhak atau melanggar kepemilikan resource (anti-IDOR) |
| `404` | `ROUTE_NOT_FOUND` / `NOT_FOUND` | Endpoint atau data aktif (`delete_at IS NULL`) tidak ditemukan |
| `409` | `DUPLICATE_ENTRY` | Melanggar partial unique index (`username`, `email`, `nis`, `nip`, `case_number`, dll.) |
| `409` | `FOREIGN_KEY_CONSTRAINT_ERROR` | Relasi Foreign Key tidak valid atau melanggar constraint referensial database |
| `409` | `DUPLICATE_CASE_REPORT` | Terdeteksi laporan kasus kembar dalam jendela deduplikasi singkat |
| `409` | `IDEMPOTENCY_CONFLICT` | `Idempotency-Key` sama dipakai untuk payload berbeda atau masih in-flight |
| `409` | `SCHEDULE_CONFLICT` | Slot jadwal konselor bentrok pada `counseling_appointments` |
| `409` | `RESOURCE_IN_USE` | Gagal soft delete karena masih direferensikan data aktif lain |
| `422` | `INVALID_STATUS_TRANSITION` | Transisi status ilegal atau status lintas domain (Kasus vs Janji Temu) |
| `422` | `DATABASE_VALIDATION_ERROR` | Validasi constraint database gagal |
| `429` | `TOO_MANY_REQUESTS` | Melewati batas rate limit (login, pembuatan kasus/jadwal, upload) |
| `500` | `INTERNAL_SERVER_ERROR` / `DATABASE_ERROR` | Error internal server (detail hanya di log server) |
| `503` | `DATABASE_UNAVAILABLE` | Koneksi PostgreSQL tidak tersedia |

---

## 2. Authentication, Session & Refresh Token Rotation (Slice 1)

### 2.1 Mekanisme Token & Cookie
- **Access Token (JWT):** masa berlaku `15 menit`, dikirim melalui body JSON (`data.access_token`) dan dikirim klien lewat header `Authorization: Bearer <token>`.
  - Payload minimal: `{ sub: user.id, role: role.name, jti: crypto.randomUUID() }`.
- **Refresh Token (JWT):** masa berlaku `7 hari`, dikirim melalui **`HttpOnly` Cookie** (`simbk_refresh_token`):
  - Flags: `HttpOnly`, `SameSite=Lax`, `Path=/api/v1/auth`, `Secure` (wajib `true` saat `NODE_ENV=production`).
  - Tidak pernah disimpan di `localStorage` atau diekspos ke JavaScript browser.

### 2.2 Tabel Teknis `refresh_tokens` (Migration Baru di Fase 3 — Slice 1)
Untuk mencegah penyalahgunaan token curian dan memastikan logout benar-benar mematikan sesi di server (sesuai [04-production-readiness.md](./04-production-readiness.md)), Slice 1 akan menambahkan 1 tabel teknis `refresh_tokens`:

| Kolom | Tipe PostgreSQL | Keterangan |
| :--- | :--- | :--- |
| `id` | `BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY` | Primary key |
| `user_id` | `BIGINT NOT NULL FK(users.id)` | Pemilik sesi (`ON UPDATE CASCADE ON DELETE RESTRICT`) |
| `token_hash` | `VARCHAR(64) NOT NULL` | SHA-256 hex dari refresh token (bukan token mentah!) |
| `family_id` | `VARCHAR(36) NOT NULL` | UUID sesi login (`crypto.randomUUID()`) untuk *reuse detection* |
| `expires_at` | `TIMESTAMPTZ NOT NULL` | Waktu kedaluwarsa token |
| `revoked_at` | `TIMESTAMPTZ NULL` | Diisi saat token dirotasi, logout, atau akun dinonaktifkan |
| `replaced_by_token_hash` | `VARCHAR(64) NULL` | Hash token pengganti setelah rotasi |
| `user_agent` | `VARCHAR(255) NULL` | Metadata perangkat (audit keamanan) |
| `ip_address` | `VARCHAR(45) NULL` | IP klien saat token diterbitkan |
| `create_at`, `update_at`, `delete_at` | `TIMESTAMPTZ` | Wajib mengikuti standar SIMBK + trigger `set_update_at()` |

- **Index wajib:** `uq_refresh_tokens_token_hash (token_hash) WHERE delete_at IS NULL`, `idx_refresh_tokens_user_id (user_id)`, `idx_refresh_tokens_family_id (family_id)`.
- **Aturan Rotation, Global Lock Ordering, Grace Window & Reuse Detection:**
  - **Aturan Global Lock Order (Anti-Deadlock `40P01`):** Seluruh transaksi yang menyentuh `users` dan `refresh_tokens` **wajib mengunci `users` terlebih dahulu, baru `refresh_tokens`**.
  1. Saat `POST /auth/refresh`, backend memverifikasi signature JWT cookie untuk mengekstrak `sub` (`user_id`), menghitung SHA-256 `token_hash`, lalu di dalam 1 transaksi mengunci baris secara berurutan (`users` → `refresh_tokens`):
     ```sql
     SELECT id, role_id, is_active, delete_at FROM users
     WHERE id = :sub
     FOR SHARE;

     SELECT * FROM refresh_tokens
     WHERE token_hash = :token_hash AND user_id = :sub AND delete_at IS NULL
     FOR UPDATE;
     ```
  2. **Cabang A — Token Aktif & User Valid (`revoked_at IS NULL` & `expires_at > NOW()` & `users.is_active = true` & `users.delete_at IS NULL`):** Tandai token lama `revoked_at = NOW()` + `replaced_by_token_hash = :new_hash`, simpan baris token baru pada `family_id` yang sama, lalu set cookie baru dan kembalikan `access_token` baru.
  3. **Cabang B — Rotasi Paralel dalam Grace Window (`revoked_at IS NOT NULL` AND `replaced_by_token_hash IS NOT NULL` AND `NOW() - revoked_at <= INTERVAL '10 seconds'`):** Diperlakukan sebagai request paralel yang sah (multi-tab / retry jaringan). **Jangan** cabut `family_id` dan **jangan** hapus cookie browser; kembalikan `401 TOKEN_ROTATED` agar tab/request kedua (dikombinasikan dengan *single-flight refresh lock* di Frontend `src/lib/`) cukup mengulang request dengan cookie hasil rotasi terbaru.
  4. **Cabang C — Reuse / Pencurian Sejati (`revoked_at IS NOT NULL` AND (`replaced_by_token_hash IS NULL` OR `NOW() - revoked_at > INTERVAL '10 seconds'`)):** Cabut seluruh sesi pada family tersebut (`UPDATE refresh_tokens SET revoked_at = NOW() WHERE family_id = :family_id AND revoked_at IS NULL`), hapus cookie, dan kembalikan `401 TOKEN_REUSE_DETECTED`.
  5. **Cabang D — Token Tidak Ditemukan, Kedaluwarsa, atau User Non-Aktif (`row` tidak ada, atau `revoked_at IS NULL` dengan `expires_at <= NOW()` / `users.is_active = false` / `users.delete_at IS NOT NULL`):** Bila baris aktif masih ada, tandai `revoked_at = NOW()` & `replaced_by_token_hash = NULL`, hapus cookie browser, dan kembalikan `401 REFRESH_TOKEN_EXPIRED` (jika kedaluwarsa — frontend langsung redirect ke `/login`) atau `401 UNAUTHORIZED` (jika token tidak dikenal atau user non-aktif/diarsipkan).
  6. Saat `POST /auth/logout`, tandai token aktif `revoked_at = NOW()`, `replaced_by_token_hash = NULL`. Saat `ADMIN` menonaktifkan user (`PATCH /users/:id` `is_active = false`), jalankan **dalam 1 transaksi** mengikuti lock order global: `SELECT id FROM users WHERE id = :id AND delete_at IS NULL FOR UPDATE` → `UPDATE users SET is_active = false` → `UPDATE refresh_tokens SET revoked_at = NOW(), replaced_by_token_hash = NULL WHERE user_id = :id AND revoked_at IS NULL`.

### 2.3 Environment Variables Tambahan di Slice 1
- `JWT_ACCESS_SECRET` (minimal **32-byte random hex / 64 karakter hex**, selaras dengan [04-production-readiness.md](./04-production-readiness.md))
- `JWT_REFRESH_SECRET` (minimal **32-byte random hex / 64 karakter hex**, berbeda dari access secret)
- `JWT_ACCESS_EXPIRES_IN` (default `15m`)
- `JWT_REFRESH_EXPIRES_IN` (default `7d`)
- `ADMIN_CAN_READ_CONFIDENTIAL_NOTES` (enum `'true' | 'false'`, default `'true'` — kebijakan terpusat catatan rahasia untuk `ADMIN`)

---

## 3. RBAC Matrix, Policy Catatan Rahasia & Anti-IDOR

### 3.1 Empat Role Resmi (`roles`)
1. `ADMIN` — Super-access seluruh konfigurasi, master data, operasional BK, dan laporan.
2. `COUNSELOR` — Guru BK yang menangani kasus, janji temu, sesi, catatan rahasia, tindak lanjut, dan lampiran.
3. `HOMEROOM_TEACHER` — Wali Kelas yang dapat melaporkan kasus baru dan memantau siswa/kasus khusus di kelas yang ia ampu (`classrooms.homeroom_teacher_id`).
4. `STUDENT` — Siswa (Portal Siswa `/student`) yang hanya mengajukan/memantau janji temu miliknya sendiri dan membaca notifikasi miliknya.

### 3.2 Matriks Izin per Resource

| Resource | `ADMIN` | `COUNSELOR` | `HOMEROOM_TEACHER` | `STUDENT` |
| :--- | :--- | :--- | :--- | :--- |
| **Lookup Tables** (9 tabel) | CRUD + Archive | Read | Read | Read *(whitelist: `genders`, `academic-years`, `case-statuses?scope=appointment`, `counseling-methods`)* |
| **Users** | CRUD + Toggle `is_active` | Read *(own via `/auth/me`)* | Read *(own via `/auth/me`)* | Read *(own via `/auth/me`)* |
| **Teachers** | CRUD + Archive | Read | Read | Read *(daftar konselor untuk janji temu)* |
| **Students** | CRUD + Archive | Read | Read *(hanya siswa di kelas ampuannya)* | Read *(profil & kelas aktif sendiri via `/auth/me`)* |
| **Student Class Histories** | Create + Read + Update *(ditutup via `end_date`, tanpa Archive)* | Read | Read *(hanya siswa di kelas ampuannya)* | Read *(kelas aktif sendiri via `/auth/me`)* |
| **Classrooms** | CRUD + Archive | Read | Read *(hanya kelas ampuannya)* | Read *(kelas aktif sendiri via `/auth/me`)* |
| **Counseling Cases** | Full CRUD + Archive | CRUD *(eksklusif `counselor_id === actorTeacherId`)* | **Create** *(hanya untuk siswa aktif di kelas ampuannya; dilindungi anti-spam)* + **Read** *(hanya siswa di kelas ampuannya)* | **Ditolak (`403`)** |
| **Counseling Appointments** | Create + Read + Update + Cancel *(tanpa Archive)* | Create + Read + Update + Cancel *(eksklusif `counselor_id === actorTeacherId`)* | Read *(jadwal siswa di kelas ampuannya)* | **Create** *(`student_id` dari sesi, bukan body)* + **Read/Cancel** *(milik sendiri)* |
| **Counseling Sessions** | Full CRUD + Archive | CRUD *(eksklusif pada kasus `counselor_id === actorTeacherId`)* | Read **DTO metadata ringkas saja** *(tanpa `discussion` & `result`, lihat 3.4)* | **Ditolak (`403`)** |
| **Counseling Notes (`is_confidential = false`)** | Full CRUD + Archive | CRUD *(eksklusif pada kasus `counselor_id === actorTeacherId`)* | Read *(kasus di kelas ampuannya)* | **Ditolak (`403`)** |
| **Counseling Notes (`is_confidential = true`)** | **Policy-Controlled Super-Access** *(lihat 3.3)* | CRUD *(eksklusif pada kasus `counseling_cases.counselor_id === actorTeacherId`)* | **Ditolak Mutlak (`403` / difilter di SQL)** | **Ditolak Mutlak (`403`)** |
| **Counseling Followups** | Full CRUD + Archive | CRUD *(eksklusif pada kasus `counseling_cases.counselor_id === actorTeacherId`)* | Read *(kasus di kelas ampuannya)* | **Ditolak (`403`)** |
| **Counseling Attachments** | Full CRUD + Download | CRUD + Download *(eksklusif pada kasus `counseling_cases.counselor_id === actorTeacherId` via join `case_id`)* | **Ditolak Mutlak (`403`)** *(lihat 3.4)* | **Ditolak (`403`)** |
| **Notifications** | Read/Update *(milik sendiri)* | Read/Update *(milik sendiri)* | Read/Update *(milik sendiri)* | Read/Update *(milik sendiri)* |
| **Dashboard & Reports** | Full school-wide (`/dashboard/summary`, `/reports/cases`) | Scope `counselor_id === actorTeacherId` (`/dashboard/summary`, `/reports/cases`) | Ringkasan kelas ampuannya (`/dashboard/summary`) | Ringkasan jadwal sendiri (`/dashboard/student`) |

### 3.2.1 Aturan Ownership `COUNSELOR` & Server-Owned Fields (Anti-IDOR)
- **Aturan Kanonik Kepemilikan `COUNSELOR`:**
  - **Kasus (`counseling_cases`):** `COUNSELOR` hanya dapat membaca, mengubah, dan mengarsipkan kasus dengan `counseling_cases.counselor_id === actorTeacherId`.
  - **Janji Temu (`counseling_appointments`):** `COUNSELOR` hanya dapat membaca, membuat, menjadwal ulang (*reschedule*), dan membatalkan/menyelesaikan janji temu dengan `counseling_appointments.counselor_id === actorTeacherId` *(tanpa endpoint arsip/`DELETE`)*.
  - **Seluruh Resource Anak Kasus (`counseling_sessions`, `counseling_notes` termasuk `is_confidential = true`, `counseling_followups`, `counseling_attachments`):** Kepemilikan `COUNSELOR` ditentukan secara tunggal melalui kasus induknya: **`counseling_cases.counselor_id === actorTeacherId`** (via `case_id`; `counseling_attachments` tidak memiliki kolom `counselor_id`). Kolom `counselor_id` pada baris `sessions`/`notes`/`followups` murni berfungsi sebagai **audit penulis** (*server-owned*), bukan celah akses lintas konselor setelah kasus dialihkan.
  - Akses lintas konselor (termasuk *reassignment* `counselor_id`) hanya dimiliki `ADMIN`.
- **Server-Owned Fields (wajib diambil dari `req.user` / konteks autentikasi, bukan dipercaya dari request body):**
  - `counseling_cases.reported_by` = `req.user.id`.
  - `counseling_cases.counselor_id` = saat dibuat oleh `COUNSELOR`, wajib di-set ke `actorTeacherId` (hanya `ADMIN` & `HOMEROOM_TEACHER` yang memilih `counselor_id` konselor tujuan). Pada `PATCH /cases/:id`, `counselor_id` **tidak boleh diubah** oleh `COUNSELOR` (hanya `ADMIN` yang boleh melakukan *reassignment*). Setiap `counselor_id` target yang dipilih wajib divalidasi sebagai `teachers` aktif (`delete_at IS NULL`) yang terhubung ke `users` aktif (`is_active = true`, `delete_at IS NULL`) dengan role **`COUNSELOR`** (bukan wali kelas/guru non-BK).
  - `counseling_appointments.counselor_id` = saat dibuat oleh `COUNSELOR`, wajib di-set ke `actorTeacherId` (`ADMIN` & `STUDENT` memilih konselor target yang valid sebagai `teachers` aktif ber-role **`COUNSELOR`** dengan `users.is_active = true`). Pada `PATCH /appointments/:id`, `counselor_id` **tidak boleh diubah** oleh `COUNSELOR` (hanya `ADMIN` yang boleh melakukan *reassignment*).
  - `counseling_sessions.counselor_id`, `counseling_notes.counselor_id`, `counseling_followups.counselor_id` = wajib `actorTeacherId` bila aktor adalah `COUNSELOR` (hanya `ADMIN` yang boleh menentukan `counselor_id` eksplisit).
  - `counseling_attachments.uploaded_by` = `req.user.id`.
  - `counseling_appointments.student_id` = `actorStudentId` bila aktor adalah `STUDENT`.

### 3.3 Kebijakan Catatan Rahasia (`is_confidential = true`)
1. **Default Super-Access untuk `ADMIN` yang Dapat Diubah:**
   - Seluruh pengecekan izin membaca/mengelola catatan rahasia wajib melewati helper terpusat di Service/Policy layer: `canAccessConfidentialNote(actor, note)` (bukan `if (role === 'ADMIN')` yang tersebar).
   - Default policy `ADMIN_CAN_READ_CONFIDENTIAL_NOTES=true` mengizinkan `ADMIN` sesuai kebutuhan operasional awal; **catatan least-privilege:** untuk sekolah dengan kebijakan privasi ketat, setel ke `'false'` agar catatan psikologis eksklusif untuk konselor.
   - **Perilaku eksplisit saat `ADMIN_CAN_READ_CONFIDENTIAL_NOTES=false`:**
     - `GET /api/v1/cases/:caseId/notes`: wajib memakai `CounselingNote.scope('publicOnly')` (`WHERE is_confidential = false`).
     - `GET` / `PATCH` / `DELETE` pada catatan dengan `is_confidential = true`: ditolak `403 FORBIDDEN`.
     - `POST /api/v1/cases/:caseId/notes` dengan `is_confidential = true`: ditolak `403 FORBIDDEN` untuk `ADMIN` (eksklusif `COUNSELOR`).
   - Di UI Frontend ([03-design-system-and-mockup.md](./03-design-system-and-mockup.md)), konten catatan dengan `is_confidential = true` wajib tampil **masked/blur secara default** dengan tombol eksplisit **"Tampilkan Isi Catatan"**.
2. **Proteksi Level Query (Anti-IDOR):**
   - Untuk `HOMEROOM_TEACHER`, query `counseling_notes` wajib menggunakan `CounselingNote.scope('publicOnly')` (`WHERE is_confidential = false`).
   - Untuk `COUNSELOR`, akses ke catatan rahasia mengikuti aturan kanonik Bagian 3.2.1: hanya diizinkan jika **`counseling_cases.counselor_id === actorTeacherId`** (via `case_id`).
   - Isi `note_content` wajib di-redact dari seluruh log aplikasi (`pino` redact paths).

### 3.4 Batas Akses `HOMEROOM_TEACHER` pada `counseling_sessions` & `counseling_attachments`
Karena tabel `counseling_sessions` dan `counseling_attachments` tidak memiliki kolom `is_confidential`:
- **`counseling_attachments`:** Akses `HOMEROOM_TEACHER` **ditolak mutlak (`403 FORBIDDEN`)** pada seluruh endpoint (list, upload, download, delete) untuk mencegah kebocoran dokumen sensitif.
- **`counseling_sessions`:** `HOMEROOM_TEACHER` hanya diizinkan membaca **DTO metadata ringkas** (diproyeksikan langsung via `attributes` whitelist di level query SQL) agar wali kelas mengetahui apakah siswa telah mengikuti sesi konseling tanpa membuka isi curhatan:
  - **Field yang diizinkan:** `id`, `case_id`, `session_number`, `session_date`, `start_time`, `end_time`, `location`, `method` (`id`, `name`), `outcome` (`id`, `name`), `counselor` (`id`, `name`), `create_at`.
  - **Field yang wajib dikecualikan:** `discussion`, `result`.

---

## 4. Anti-Spam & Anti-Double-Submit Guardrails (Khusus `POST /cases` & `POST /appointments`)

Untuk mencegah wali kelas (atau pengguna lain) secara tidak sengaja maupun sengaja membuat laporan kasus / janji temu kembar akibat klik berulang (*double-click* / *spam submit*), backend menerapkan **3 lapis pertahanan** secara berurutan:

1. **Lapis 1 — Rate Limiting (`express-rate-limit`, berbasis `req.user.id` / IP):**
   - `POST /api/v1/cases`: maksimal **5 request per 5 menit** per user.
   - `POST /api/v1/appointments`: maksimal **5 request per 5 menit** per user.
   - `POST /api/v1/cases/:caseId/attachments`: maksimal **10 upload per 10 menit** per user.
   - `POST /api/v1/auth/login`: maksimal **10 percobaan per 15 menit** per IP + identifier.
   - Melewati batas → `429 TOO_MANY_REQUESTS` (dengan header `Retry-After`).
2. **Lapis 2 — `Idempotency-Key` Header (Anti Double-Click / Retry Jaringan):**
   - Header `Idempotency-Key: <uuid>` bersifat **opsional namun direkomendasikan** pada `POST /api/v1/cases` dan `POST /api/v1/appointments` (Frontend membangkitkan UUID via `crypto.randomUUID()` per sesi submit form):
     - Jika header **tidak dikirim** → request tetap diproses dan dilindungi Lapis 1 (Rate Limit) + Lapis 3 (Deduplication).
     - Jika header **dikirim namun bukan UUID valid** → tolak `400 VALIDATION_ERROR`.
   - Backend menyimpan cache idempotency **in-memory per-instance** (TTL 10 menit, batas maksimum **1.000 entri** dengan eviksi entri tertua/expired; saat scaling multi-instance di Fase 5, pindahkan store ke Redis bersama rate-limiter sesuai [04-production-readiness.md](./04-production-readiness.md)) dengan kunci `${userId}:${method}:${path}:${idempotencyKey}` + hash SHA-256 payload:
     - Hanya respons **sukses (`2xx`)** yang di-cache (respons gagal `4xx`/`5xx` tidak di-cache sehingga user dapat memperbaiki input dan mengirim ulang).
     - Jika key sama + payload identik + request pertama sukses → replay respons yang sama (`200`/`201`) tanpa membuat record baru.
     - Jika key sama namun request pertama masih *in-flight* atau payload berbeda → kembalikan `409 IDEMPOTENCY_CONFLICT`.
3. **Lapis 3 — Short-Window Deduplication (Service Layer):**
   - `reported_date` default ke tanggal hari ini WIB (`Asia/Jakarta`) di server bila tidak dikirim klien.
   - Sebelum `INSERT` pada `POST /api/v1/cases`, Service memeriksa apakah sudah ada kasus aktif (`delete_at IS NULL`) yang berstatus `OPEN` untuk kombinasi `(student_id, category_id, LOWER(TRIM(title)))` dengan `create_at >= NOW() - INTERVAL '10 minutes'` *(menggunakan `create_at` server agar jendela 10 menit tidak dapat di-bypass dengan memanipulasi `reported_date`)* atau `reported_date` yang sama.
   - Jika ditemukan → tolak dengan `409 DUPLICATE_CASE_REPORT` dan `details` patuh format `ErrorDetail[]`: `[{ "field": "title", "message": "Kasus serupa sudah dilaporkan (BK-2026-0041)" }]`.
   - *Catatan Arsitektur:* Tidak dipasang `UNIQUE` permanen di PostgreSQL pada `(student_id, category_id, title)` karena siswa secara sah bisa mengalami permasalahan kategori serupa di semester atau tahun ajaran berbeda.

### 4.1 Kontrol Konkurensi & Anti-Race-Condition (6 Titik Kritis)
Untuk mencegah *race condition* pada request paralel di PostgreSQL, Service layer wajib menerapkan mekanisme berikut dalam transaksi:
1. **Refresh Token Rotation (`/auth/refresh`) vs Admin Deactivation:** Gunakan **urutan lock global `users` dulu baru `refresh_tokens`** (`users FOR SHARE` → `refresh_tokens FOR UPDATE` di `/auth/refresh`; `users FOR UPDATE` → update `users` → bulk revoke `refresh_tokens` dalam 1 transaksi saat deaktivasi) untuk mencegah deadlock `40P01`, dikombinasikan dengan **grace window 10 detik** untuk rotasi paralel (`401 TOKEN_ROTATED`) sesuai Bagian 2.2.
2. **Appointment Overlap Check (`POST`/`PATCH /appointments`):** Gunakan `SELECT pg_advisory_xact_lock(hashtext('appt:' || counselor_id || ':' || appointment_date))` dalam transaksi sebelum cek overlap & insert (dan evaluasi `btree_gist` exclusion constraint di Slice 4).
3. **Case Deduplication & `case_number` (`POST /cases`):** Gunakan `pg_advisory_xact_lock` berbasis `(student_id, category_id)` saat dedupe check, serta generator `case_number` `BK-YYYY-XXXX` dengan retry terbatas pada `23505 unique_violation`.
4. **Auto-Increment `session_number` (`POST /cases/:caseId/sessions`):** Kunci baris induk `SELECT id FROM counseling_cases WHERE id = :caseId FOR UPDATE` sebelum menghitung `MAX(session_number) + 1` (plus retry pada `23505`).
5. **Transisi Status Paralel (`PATCH /cases/:id/status` & `PATCH /appointments/:id/status`):** Gunakan `SELECT ... FOR UPDATE` pada baris target dalam transaksi sebelum memvalidasi state machine dan memperbarui `status_id` agar dua perubahan status paralel tidak saling menimpa.
6. **Aktivasi Tunggal `academic_years`:** Update `is_active = false` lalu set target `true` dalam 1 transaksi (disertai migration partial unique index `uq_academic_years_single_active ON academic_years (is_active) WHERE is_active = true AND delete_at IS NULL` di Slice 2).

---

## 5. State Machines & Whitelist `case_statuses`

Karena `counseling_cases.status_id` dan `counseling_appointments.status_id` berbagi tabel `case_statuses`, Service layer wajib menegakkan whitelist domain dan transisi legal berikut:

### 5.1 Case Status Machine (Whitelist: `OPEN`, `IN_PROGRESS`, `MONITORING`, `RESOLVED`, `CLOSED`)
```mermaid
stateDiagram-v2
    [*] --> OPEN
    OPEN --> IN_PROGRESS
    OPEN --> CLOSED : Dibatalkan / duplikat administratif
    IN_PROGRESS --> MONITORING
    IN_PROGRESS --> RESOLVED
    MONITORING --> IN_PROGRESS : Perlu sesi lanjutan
    MONITORING --> RESOLVED
    RESOLVED --> MONITORING : Kambuh / evaluasi ulang
    RESOLVED --> CLOSED
    CLOSED --> [*]
```
- Saat berpindah ke `RESOLVED`, `resolution_date` otomatis diisi tanggal hari ini (WIB) jika belum diisi klien.
- Saat berpindah dari `RESOLVED` kembali ke `MONITORING` (kasus kambuh / evaluasi ulang), `resolution_date` **wajib dikosongkan (`NULL`)** agar laporan tidak menampilkan tanggal selesai pada kasus yang kembali aktif.
- Transisi yang tidak ada di diagram (atau memakai status janji temu seperti `SCHEDULED`) wajib mengembalikan `422 INVALID_STATUS_TRANSITION`.

### 5.2 Appointment Status Machine (Whitelist: `SCHEDULED`, `CONFIRMED`, `CANCELLED`, `COMPLETED`)
```mermaid
stateDiagram-v2
    [*] --> SCHEDULED
    SCHEDULED --> CONFIRMED
    SCHEDULED --> CANCELLED
    CONFIRMED --> COMPLETED
    CONFIRMED --> CANCELLED
    CANCELLED --> [*]
    COMPLETED --> [*]
```
- `STUDENT` hanya boleh memicu transisi `SCHEDULED` → `CANCELLED` (atau `CONFIRMED` → `CANCELLED` sebelum jam mulai) pada janji temu miliknya sendiri.
- `COUNSELOR` & `ADMIN` dapat memicu `CONFIRMED`, `COMPLETED`, dan `CANCELLED`.

---

## 6. Endpoint Catalog per Vertical Slice (Fase 3)

### Slice 1 — Auth & RBAC (`src/modules/auth/`)
| Method | Endpoint | Role | Deskripsi & Catatan Penting |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/login` | Public | Input `{ identifier, password }` (`identifier` = username/email di-trim & lowercase). Verify bcryptjs, terbitkan Access Token (15m) + Refresh Cookie (7d) + simpan hash di `refresh_tokens`. |
| `POST` | `/api/v1/auth/refresh` | Cookie | Baca `simbk_refresh_token`, jalankan rotation + reuse detection, terbitkan Access Token & Refresh Cookie baru. |
| `POST` | `/api/v1/auth/logout` | Auth / Cookie | Revoke refresh token aktif (`revoked_at = NOW()`), hapus cookie, kembalikan `200 OK`. |
| `GET` | `/api/v1/auth/me` | Authenticated | Kembalikan profil user aktif (tanpa `password`), `role`, `teacher_profile` (untuk Guru/Konselor), atau `student_profile` beserta **`active_classroom`** (`id`, `name`, `grade_level`, `academic_year` dari `student_class_histories` dengan `WHERE end_date IS NULL AND delete_at IS NULL ORDER BY start_date DESC, id DESC LIMIT 1`) untuk `STUDENT`, plus policy flags (`can_read_confidential_notes`). |

### Slice 2 — Master Data & Reference Management (`src/modules/lookups/`, `users/`, `teachers/`, `students/`, `classrooms/`)
| Method | Endpoint | Role | Deskripsi & Catatan Penting |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/lookups/:type` | Authenticated | `:type` whitelist: `roles`, `genders`, `academic-years`, `counseling-categories`, `case-statuses`, `case-priorities`, `referral-sources`, `counseling-methods`, `session-outcomes`. Untuk `STUDENT`, dibatasi ke whitelist publik (`genders`, `academic-years`, `case-statuses?scope=appointment`, `counseling-methods`). |
| `POST` / `PATCH` / `DELETE` | `/api/v1/lookups/:type` & `/:id` | `ADMIN` | CRUD + soft delete (cek relasi aktif → `409 RESOURCE_IN_USE`). Khusus `academic-years`, saat set `is_active = true`, nonaktifkan tahun ajaran aktif sebelumnya dalam 1 transaksi. |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/users` & `/:id` | `ADMIN` | Manajemen akun, reset password, toggle `is_active` (jika diubah ke `false`, jalankan dalam 1 transaksi dengan urutan lock `users FOR UPDATE` → update `is_active` → bulk revoke `refresh_tokens`). Normalisasi `.trim().toLowerCase()` pada `username` & `email`, konversi `'' -> null` pada field opsional. |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/teachers` & `/:id` | Read: Auth; Write: `ADMIN` | CRUD Guru / Konselor (`nip` optional `'' -> null`). |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/students` & `/:id` | Read: `ADMIN`, `COUNSELOR`, `HOMEROOM_TEACHER` (scoped); Write: `ADMIN` | CRUD Siswa (`nis` wajib unik, `nisn` optional `'' -> null`). Profil & kelas aktif `STUDENT` dibaca lewat `GET /api/v1/auth/me`. |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/classrooms` & `/:id` | Read: `ADMIN`, `COUNSELOR`, `HOMEROOM_TEACHER` (scoped); Write: `ADMIN` | CRUD Kelas per `academic_year_id`. |
| `GET` / `POST` | `/api/v1/students/:studentId/class-histories` | Read: `ADMIN`, `COUNSELOR`, `HOMEROOM_TEACHER` (scoped); Write: `ADMIN` | Daftar & pencatatan riwayat kelas siswa (otomatis menutup `end_date` riwayat aktif sebelumnya saat mutasi/naik kelas). |
| `PATCH` | `/api/v1/students/:studentId/class-histories/:historyId` | `ADMIN` | Memperbarui `start_date`, `end_date`, atau `notes` pada riwayat kelas spesifik. |

### Slice 3 — Core BK: Counseling Cases (`src/modules/cases/`)
| Method | Endpoint | Role | Deskripsi & Catatan Penting |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/cases` | `ADMIN`, `COUNSELOR` (own), `HOMEROOM_TEACHER` (scoped) | Pagination + filter `status_id`, `priority_id`, `category_id`, `counselor_id`, `student_id`, `date_from`, `date_to`, `search` (`case_number`, `title`, nama siswa). `COUNSELOR` otomatis terfilter `counselor_id === actorTeacherId`. |
| `GET` | `/api/v1/cases/:id` | `ADMIN`, `COUNSELOR` (own), `HOMEROOM_TEACHER` (scoped) | Detail kasus + ringkasan siswa, konselor, kategori, prioritas, status, dan ringkasan count **sesuai scope akses** (anti metadata-leak): `sessions_count`, `followups_count`, `notes_count` (dihitung dengan `publicOnly` untuk `HOMEROOM_TEACHER` & `ADMIN` saat policy `false`), serta `attachments_count` (**dihilangkan** dari respons untuk `HOMEROOM_TEACHER`). |
| `POST` | `/api/v1/cases` | `ADMIN`, `COUNSELOR` (own), `HOMEROOM_TEACHER` (scoped) | **Dilindungi 3 lapis anti-spam**. **Anti-IDOR:** jika pelapor `HOMEROOM_TEACHER`, backend wajib memverifikasi `student_id` aktif di kelas ampuannya (`403` jika bukan); jika `COUNSELOR`, `counselor_id` di-set ke `actorTeacherId`; `reported_by` selalu `req.user.id`. Auto-generate `case_number` `BK-YYYY-XXXX`, status awal `OPEN`, trigger notifikasi (`reference_type: 'COUNSELING_CASE'`, `reference_id: case.id`) ke `teachers.user_id` milik `counselor_id` (skip aman jika `teachers.user_id IS NULL`). |
| `PATCH` | `/api/v1/cases/:id` | `ADMIN`, `COUNSELOR` (own) | Update metadata kasus (tidak mengganti status — perubahan status lewat endpoint khusus; `counselor_id` hanya boleh diubah oleh `ADMIN`). |
| `PATCH` | `/api/v1/cases/:id/status` | `ADMIN`, `COUNSELOR` (own) | Validasi state machine kasus (Bagian 5.1) dengan row lock `FOR UPDATE`; isi `resolution_date` otomatis saat `RESOLVED` & kosongkan (`NULL`) saat kembali ke `MONITORING`. |
| `DELETE` | `/api/v1/cases/:id` | `ADMIN`, `COUNSELOR` (own) | Soft delete kasus (cek relasi aktif sesuai Bagian 7). |

### Slice 4 — Appointments & Notifications (`src/modules/appointments/`, `notifications/`)
| Method | Endpoint | Role | Deskripsi & Catatan Penting |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/appointments` | All Auth (scoped per role) | Filter `date_from`, `date_to`, `counselor_id`, `student_id`, `status_id`. `STUDENT` hanya melihat miliknya sendiri. |
| `GET` | `/api/v1/appointments/:id` | All Auth (anti-IDOR) | Detail janji temu; tolak `403` jika bukan pemilik/berwenang. |
| `POST` | `/api/v1/appointments` | `ADMIN`, `COUNSELOR` (own), `STUDENT` (own) | **Dilindungi 3 lapis anti-spam**. **Anti-IDOR & Validasi Relasi:** jika pembuat `STUDENT`, `student_id` diambil dari `req.user` (`actorStudentId`, bukan body); jika pembuat `COUNSELOR`, `counselor_id` di-set ke `actorTeacherId`; target `counselor_id` wajib merupakan guru aktif ber-role `COUNSELOR` dengan user aktif. Jika `case_id` diisi, wajib merujuk `counseling_cases` aktif (`delete_at IS NULL`) dengan `student_id` & `counselor_id` yang cocok (`422` jika tidak cocok). Validasi `end_time > start_time` & **overlap check** dengan advisory lock pada `(counselor_id, appointment_date)` untuk status aktif (`SCHEDULED`, `CONFIRMED`): `existing.start_time < new.end_time AND existing.end_time > new.start_time` → `409 SCHEDULE_CONFLICT`. Trigger notifikasi (`reference_type: 'COUNSELING_APPOINTMENT'`, `reference_id: appointment.id`) ke `teachers.user_id` (bila dibuat `STUDENT`) atau `students.user_id` (bila dibuat `COUNSELOR`/`ADMIN`); skip aman jika target `user_id IS NULL`. |
| `PATCH` | `/api/v1/appointments/:id` | `ADMIN`, `COUNSELOR` (own) | Reschedule tanggal/jam atau *reassignment* `counselor_id` (hanya `ADMIN`, target wajib role `COUNSELOR` aktif). Setiap perubahan jadwal **atau** `counselor_id` wajib menjalankan ulang **overlap check** dengan advisory lock pada `(target_counselor_id, target_appointment_date)`. Jika `case_id` diubah (non-null), wajib aktif dan cocok dengan `student_id` & `counselor_id` efektif. Trigger notifikasi (`reference_type: 'COUNSELING_APPOINTMENT'`, `reference_id: appointment.id`, skip aman jika target `user_id IS NULL`). |
| `PATCH` | `/api/v1/appointments/:id/status` | `ADMIN`, `COUNSELOR` (own), `STUDENT` (own, cancel only) | Validasi state machine janji temu (Bagian 5.2) dengan row lock `FOR UPDATE` + trigger notifikasi (`reference_type: 'COUNSELING_APPOINTMENT'`, `reference_id: appointment.id`, skip aman jika target `user_id IS NULL`). |
| `GET` | `/api/v1/notifications` | All Auth (own only) | Paginated (`page`, `limit`), filter `?is_read=false`, urut `create_at DESC`; bentuk `meta`: `{ page, limit, total, totalPages, unreadCount }`. Nilai baku `reference_type`: `'COUNSELING_CASE' \| 'COUNSELING_APPOINTMENT' \| 'COUNSELING_FOLLOWUP'`, `reference_id`: ID `string` terkait, `title` ringkas (maks 200 char, misal `"Kasus Baru Ditugaskan"` / `"Janji Temu Dikonfirmasi"`), `message` deskriptif tanpa konten rahasia. |
| `PATCH` | `/api/v1/notifications/:id/read` | All Auth (own only) | Set `is_read = true`, `read_at = NOW()`. |
| `PATCH` | `/api/v1/notifications/read-all` | All Auth (own only) | Tandai seluruh notifikasi milik user aktif sebagai terbaca. |

### Slice 5 — Sessions, Confidential Notes, Followups & Attachments (`src/modules/cases/` atau sub-modul)
| Method | Endpoint | Role | Deskripsi & Catatan Penting |
| :---: | :--- | :--- | :--- |
| `GET` / `POST` | `/api/v1/cases/:caseId/sessions` | Read: `ADMIN`, `COUNSELOR` (own), `HOMEROOM_TEACHER` (DTO metadata saja); Write: `ADMIN`, `COUNSELOR` (own) | `session_number` auto-increment aman konkurensi per kasus (`> 0`). `counselor_id` di-set dari `req.user` (konteks autentikasi) untuk `COUNSELOR`. Untuk `HOMEROOM_TEACHER`, query hanya memproyeksikan field metadata (Bagian 3.4, tanpa `discussion` & `result`). Membuat sesi pertama pada kasus `OPEN` memindahkan status ke `IN_PROGRESS` dalam 1 transaksi. |
| `PATCH` / `DELETE` | `/api/v1/sessions/:id` | `ADMIN`, `COUNSELOR` (own) | Update/soft-delete sesi konseling (cek relasi aktif sesuai Bagian 7). |
| `GET` / `POST` | `/api/v1/cases/:caseId/notes` | Read: sesuai Bagian 3.3; Write: `ADMIN` (policy), `COUNSELOR` (own) | `is_confidential` default `true`; `counselor_id` di-set dari `req.user` (konteks autentikasi) untuk `COUNSELOR`. Untuk `HOMEROOM_TEACHER` (dan `ADMIN` saat policy `false`), wajib query via `CounselingNote.scope('publicOnly')`. |
| `PATCH` / `DELETE` | `/api/v1/notes/:id` | `ADMIN` (policy), `COUNSELOR` (own) | Edit/soft-delete catatan (mematuhi Bagian 3.3). |
| `GET` / `POST` | `/api/v1/cases/:caseId/followups` | Read: `ADMIN`, `COUNSELOR` (own), `HOMEROOM_TEACHER` (scoped); Write: `ADMIN`, `COUNSELOR` (own) | Mencatat tindak lanjut & `next_followup_date`; `counselor_id` di-set dari `req.user` (konteks autentikasi) untuk `COUNSELOR`. Trigger notifikasi (`reference_type: 'COUNSELING_FOLLOWUP'`, `reference_id: followup.id`) ke `teachers.user_id` milik konselor kasus apabila dibuat oleh `ADMIN` untuk konselor lain (skip aman jika `teachers.user_id IS NULL`). |
| `PATCH` / `DELETE` | `/api/v1/followups/:id` | `ADMIN`, `COUNSELOR` (own) | Update evaluasi / `is_completed` / soft-delete. |
| `GET` / `POST` | `/api/v1/cases/:caseId/attachments` | `ADMIN`, `COUNSELOR` (own) | `multipart/form-data`, rate limit `10 upload / 10 menit`, maks ukuran `5 MB`, whitelist MIME + verifikasi *magic bytes* (PDF, PNG, JPEG; khusus **DOCX** wajib verifikasi struktur OOXML `[Content_Types].xml` & `word/document.xml`, bukan hanya magic bytes ZIP). Sanitasi `file_name` asli (hapus path separator, control char, CR/LF, kutip ganda; maks 255 char), simpan nama fisik via `crypto.randomUUID()` di folder non-publik, dan **jangan pernah** kembalikan `file_path` fisik di response JSON. `HOMEROOM_TEACHER` & `STUDENT` ditolak `403`. |
| `GET` | `/api/v1/attachments/:id/download` | `ADMIN`, `COUNSELOR` (own) | Endpoint terproteksi (anti-IDOR), set `Content-Disposition: attachment` (nama file tersanitasi RFC 5987) & `X-Content-Type-Options: nosniff`. |
| `DELETE` | `/api/v1/attachments/:id` | `ADMIN`, `COUNSELOR` (own) | Soft delete metadata di DB (file fisik diarsipkan/dibersihkan terpisah). |

### Slice 6 — Dashboard Summary & Reports (`src/modules/dashboard/`, `reports/`)
| Method | Endpoint | Role | Deskripsi & Catatan Penting |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/dashboard/summary` | `ADMIN`, `COUNSELOR`, `HOMEROOM_TEACHER` | KPI ringkas (sesuai Mockup 1 `docs/03`): `active_cases_count`, `urgent_cases_count`, `today_appointments`, `pending_followups_count`, `priority_cases` (top 5). **Scope filter wajib per role:** `ADMIN` = school-wide; `COUNSELOR` = hanya data dengan `counselor_id === actorTeacherId`; `HOMEROOM_TEACHER` = hanya data siswa aktif di kelas yang diampunya (`classrooms.homeroom_teacher_id === actorTeacherId`). |
| `GET` | `/api/v1/dashboard/student` | `STUDENT` | Ringkasan Portal Siswa (sesuai Mockup 3 `docs/03`): jadwal konseling mendatang milik siswa aktif, riwayat janji temu, dan jumlah notifikasi belum dibaca. |
| `GET` | `/api/v1/reports/cases` | `ADMIN`, `COUNSELOR` (own) | Filter `academic_year_id` (di-resolve ke rentang `academic_years.start_date..end_date` lalu diterapkan pada `counseling_cases.reported_date BETWEEN start_date AND end_date`), `date_from`, `date_to`, `category_id`; `COUNSELOR` hanya melihat agregasi kasus miliknya (`counselor_id === actorTeacherId`). Mengembalikan agregasi per kategori, status, prioritas, dan tren bulanan untuk Chart.js. |

---

## 7. App-Layer Soft-Delete Integrity Rules (`409 RESOURCE_IN_USE`)

Karena soft delete (`UPDATE ... SET delete_at = NOW()`) tidak memicu constraint `ON DELETE RESTRICT` maupun `ON DELETE SET NULL` di PostgreSQL, Service layer **wajib** memeriksa keberadaan baris aktif (`delete_at IS NULL`) berikut sebelum memanggil `model.destroy()`. Untuk menjaga keutuhan riwayat audit BK, **seluruh relasi aktif di bawah ini memblokir penghapusan dengan `409 RESOURCE_IN_USE`** (tidak ada pengecualian ambigu):

| Resource yang Akan Diarsipkan | Relasi Aktif yang Memblokir (`409 RESOURCE_IN_USE`) |
| :--- | :--- |
| **Semua 9 Lookup Tables** (`roles`, `genders`, `academic_years`, `counseling_categories`, `case_statuses`, `case_priorities`, `referral_sources`, `counseling_methods`, `session_outcomes`) | Masih direferensikan baris aktif (`delete_at IS NULL`) di tabel child (`users`, `teachers`, `students`, `classrooms`, `counseling_cases`, `counseling_appointments`, `counseling_sessions`) — termasuk `referral_sources` & `session_outcomes` agar riwayat kasus/sesi tidak kehilangan konteks |
| **`users`** | Masih direferensikan baris aktif pada `teachers.user_id`, `students.user_id`, `counseling_cases.reported_by`, `counseling_attachments.uploaded_by`, `notifications.user_id`, atau `refresh_tokens.user_id` *(rekomendasi operasional: nonaktifkan akun via `is_active = false` + revoke `refresh_tokens`, bukan soft delete)* |
| **`teachers`** | Masih direferensikan baris aktif pada `classrooms.homeroom_teacher_id`, `counseling_cases.counselor_id`, `counseling_appointments.counselor_id`, `counseling_sessions.counselor_id`, `counseling_notes.counselor_id`, atau `counseling_followups.counselor_id` |
| **`students`** | Masih direferensikan baris aktif pada `student_class_histories.student_id`, `counseling_cases.student_id`, atau `counseling_appointments.student_id` |
| **`classrooms`** | Masih direferensikan baris aktif pada `student_class_histories.classroom_id` |
| **`counseling_cases`** | Masih memiliki baris aktif pada `counseling_appointments.case_id`, `counseling_sessions.case_id`, `counseling_notes.case_id`, `counseling_followups.case_id`, atau `counseling_attachments.case_id` |
| **`counseling_sessions`** | Masih memiliki baris aktif pada `counseling_notes.session_id`, `counseling_followups.session_id`, atau `counseling_attachments.session_id` |

---

## 8. Deferred Index Optimizations (Reminder Fase 3)
Saat mengimplementasikan Slice 3, Slice 4, dan Slice 5, setiap query list & overlap check wajib diuji dengan `EXPLAIN ANALYZE` di Beekeeper Studio merujuk daftar checklist di [02-database-and-flowchart.md](./02-database-and-flowchart.md) sebelum menambahkan migration index komposit baru.
