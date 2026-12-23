# 05. REST API Contract, RBAC Policy & Business Rules (SIMBK)

Dokumen ini adalah **Single Source of Truth** untuk seluruh kontrak REST API antara **Backend (Express.js + TypeScript + Sequelize)** pada Fase 3 dan **Frontend (Next.js 16 App Router + TanStack Query + Zod)** pada Fase 4.

Seluruh nama tabel, kolom, status, dan role pada kontrak ini diselaraskan 1:1 dengan [simbk_postgresql_schema.sql](./Database-Schema/simbk_postgresql_schema.sql), [02-database-and-flowchart.md](./02-database-and-flowchart.md), dan 21 model di `backend/src/database/models/`.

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
| `401` | `TOKEN_EXPIRED` | Access token kedaluwarsa (sinyal bagi frontend memanggil `/auth/refresh`) |
| `401` | `TOKEN_REUSE_DETECTED` | Refresh token yang sudah dicabut dipakai ulang (seluruh family dicabut) |
| `403` | `FORBIDDEN` | Role tidak berhak atau melanggar kepemilikan resource (anti-IDOR) |
| `404` | `ROUTE_NOT_FOUND` / `NOT_FOUND` | Endpoint atau data aktif (`delete_at IS NULL`) tidak ditemukan |
| `409` | `DUPLICATE_ENTRY` | Melanggar partial unique index (`username`, `email`, `nis`, `nip`, `case_number`, dll.) |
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
- **Aturan Rotation & Reuse Detection:**
  1. Saat `POST /auth/refresh`, backend memverifikasi JWT cookie, menghitung SHA-256 `token_hash`, lalu mencari baris di `refresh_tokens`.
  2. Jika baris ditemukan namun `revoked_at IS NOT NULL` → **terdeteksi token reuse / pencurian**: backend langsung menandai `revoked_at = NOW()` untuk **seluruh baris dengan `family_id` yang sama**, menghapus cookie, dan mengembalikan `401 TOKEN_REUSE_DETECTED`.
  3. Jika valid dan `users.is_active = true` serta `users.delete_at IS NULL` → dalam 1 transaksi, tandai token lama `revoked_at = NOW()` + isi `replaced_by_token_hash`, simpan baris token baru pada `family_id` yang sama, lalu set cookie baru dan kirim `access_token` baru.
  4. Saat `POST /auth/logout` atau saat admin menonaktifkan user (`is_active = false`), semua token aktif terkait langsung di-revoke (`revoked_at = NOW()`).

### 2.3 Environment Variables Tambahan di Slice 1
- `JWT_ACCESS_SECRET` (min 32 karakter random hex)
- `JWT_REFRESH_SECRET` (min 32 karakter random hex, berbeda dari access secret)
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
| **Lookup Tables** (9 tabel) | CRUD + Archive | Read | Read | Read *(subset publik)* |
| **Users** | CRUD + Toggle `is_active` | Read *(own profile)* | Read *(own profile)* | Read *(own profile)* |
| **Teachers** | CRUD + Archive | Read | Read | Read *(daftar konselor untuk janji temu)* |
| **Students & Class Histories** | CRUD + Archive | Read | Read *(hanya siswa di kelas ampuannya)* | Read *(profil sendiri)* |
| **Classrooms** | CRUD + Archive | Read | Read *(hanya kelas ampuannya)* | Read *(kelas sendiri)* |
| **Counseling Cases** | Full CRUD + Archive | CRUD *(kasus miliknya / tim BK)* | **Create** *(dilindungi anti-spam)* + **Read** *(hanya siswa di kelas ampuannya)* | **Ditolak (`403`)** |
| **Counseling Appointments** | Full CRUD + Archive | CRUD *(jadwal miliknya)* | Read *(jadwal siswa di kelas ampuannya)* | **Create** + **Read/Cancel** *(hanya milik sendiri)* |
| **Counseling Sessions** | Full CRUD + Archive | CRUD *(sesi pada kasusnya)* | Read *(ringkasan non-rahasia kasus di kelas ampuannya)* | **Ditolak (`403`)** |
| **Counseling Notes (`is_confidential = false`)** | Full CRUD + Archive | CRUD *(catatan kasusnya)* | Read *(kasus di kelas ampuannya)* | **Ditolak (`403`)** |
| **Counseling Notes (`is_confidential = true`)** | **Policy-Controlled Super-Access** *(lihat 3.3)* | CRUD *(hanya `counselor_id` pemilik / konselor kasus)* | **Ditolak Mutlak (`403` / difilter di SQL)** | **Ditolak Mutlak (`403`)** |
| **Counseling Followups** | Full CRUD + Archive | CRUD *(kasusnya)* | Read *(kasus di kelas ampuannya)* | **Ditolak (`403`)** |
| **Counseling Attachments** | Full CRUD + Download | CRUD + Download *(kasusnya)* | Read + Download *(non-rahasia di kelas ampuannya)* | **Ditolak (`403`)** |
| **Notifications** | Read/Update *(milik sendiri)* | Read/Update *(milik sendiri)* | Read/Update *(milik sendiri)* | Read/Update *(milik sendiri)* |
| **Dashboard & Reports** | Full school-wide | Scope konselor / BK | Ringkasan kelas ampuannya | Ringkasan jadwal sendiri (`/student`) |

### 3.3 Kebijakan Catatan Rahasia (`is_confidential = true`)
1. **Default Super-Access untuk `ADMIN` yang Dapat Diubah:**
   - Seluruh pengecekan izin membaca catatan rahasia wajib melewati satu helper terpusat di Service/Policy layer: `canReadConfidentialNotes(actor, note)` (bukan `if (role === 'ADMIN')` yang tersebar di banyak file).
   - Default policy mengizinkan `ADMIN` (`ADMIN_CAN_READ_CONFIDENTIAL_NOTES=true`), namun dapat dibatasi kapan saja (baik lewat konfigurasi policy maupun pengaturan RBAC di UI Frontend nanti) tanpa mengubah struktur query.
   - Di UI Frontend ([03-design-system-and-mockup.md](./03-design-system-and-mockup.md)), konten catatan dengan `is_confidential = true` wajib tampil dalam keadaan **masked/blur secara default** dengan tombol eksplisit **"Tampilkan Isi Catatan"** agar aman dari pandangan orang di sekitar layar.
2. **Proteksi Level Query (Anti-IDOR):**
   - Untuk `HOMEROOM_TEACHER`, query `counseling_notes` wajib menggunakan `CounselingNote.scope('publicOnly')` (`WHERE is_confidential = false`).
   - Untuk `COUNSELOR`, akses ke catatan rahasia hanya diizinkan jika `note.counselor_id === actorTeacherId` atau `case.counselor_id === actorTeacherId`.
   - Isi `note_content` wajib di-redact dari seluruh log aplikasi (`pino` redact paths).

---

## 4. Anti-Spam & Anti-Double-Submit Guardrails (Khusus `POST /cases` & `POST /appointments`)

Untuk mencegah wali kelas (atau pengguna lain) secara tidak sengaja maupun sengaja membuat laporan kasus / janji temu kembar akibat klik berulang (*double-click* / *spam submit*), backend menerapkan **3 lapis pertahanan** secara berurutan:

1. **Lapis 1 — Rate Limiting (`express-rate-limit`, berbasis `req.user.id`):**
   - `POST /api/v1/cases`: maksimal **5 request per 5 menit** per user.
   - `POST /api/v1/appointments`: maksimal **5 request per 5 menit** per user.
   - `POST /api/v1/auth/login`: maksimal **10 percobaan per 15 menit** per IP + identifier.
   - Melewati batas → `429 TOO_MANY_REQUESTS` (dengan header `Retry-After`).
2. **Lapis 2 — `Idempotency-Key` Header (Anti Double-Click / Retry Jaringan):**
   - Frontend wajib membangkitkan UUID per sesi pengisian form (`crypto.randomUUID()`) dan mengirimkannya lewat header `Idempotency-Key: <uuid>` pada `POST /api/v1/cases` dan `POST /api/v1/appointments`.
   - Backend menyimpan cache idempotency ber-TTL singkat (in-memory Map dengan TTL 10 menit dan cleanup periodik — tanpa Redis di tahap awal sesuai YAGNI) dengan kunci `${userId}:${method}:${path}:${idempotencyKey}` + hash SHA-256 payload:
     - Jika key sama + payload identik + request pertama sudah selesai → kembalikan respons yang sama (`200`/`201`) tanpa membuat record baru.
     - Jika key sama namun request pertama masih diproses atau payload berbeda → kembalikan `409 IDEMPOTENCY_CONFLICT`.
3. **Lapis 3 — Short-Window Deduplication (Service Layer):**
   - Sebelum `INSERT` pada `POST /api/v1/cases`, Service memeriksa apakah sudah ada kasus aktif (`delete_at IS NULL`) yang berstatus `OPEN` untuk kombinasi `(student_id, category_id, LOWER(TRIM(title)))` yang dibuat dalam **10 menit terakhir** atau pada `reported_date` yang sama.
   - Jika ditemukan → tolak dengan `409 DUPLICATE_CASE_REPORT` (disertai `details` berisi `existing_case_number` agar user tahu laporan sudah masuk).
   - *Catatan Arsitektur:* Tidak dipasang `UNIQUE` permanen di PostgreSQL pada `(student_id, category_id, title)` karena siswa secara sah bisa mengalami permasalahan kategori serupa di semester atau tahun ajaran berbeda.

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
- Saat berpindah ke `RESOLVED`, `resolution_date` otomatis diisi tanggal hari ini jika belum diisi klien.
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
| `GET` | `/api/v1/auth/me` | Authenticated | Kembalikan profil user aktif (tanpa `password`), `role`, serta `teacher_profile` / `student_profile` bila ada + policy flags (`can_read_confidential_notes`). |

### Slice 2 — Master Data & Reference Management (`src/modules/lookups/`, `users/`, `teachers/`, `students/`, `classrooms/`)
| Method | Endpoint | Role | Deskripsi & Catatan Penting |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/lookups/:type` | Authenticated | `:type` whitelist: `roles`, `genders`, `academic-years`, `counseling-categories`, `case-statuses`, `case-priorities`, `referral-sources`, `counseling-methods`, `session-outcomes`. Untuk `case-statuses`, dukung query `?scope=case\|appointment`. |
| `POST` / `PATCH` / `DELETE` | `/api/v1/lookups/:type` & `/:id` | `ADMIN` | CRUD + soft delete (cek relasi aktif → `409 RESOURCE_IN_USE`). Khusus `academic-years`, saat set `is_active = true`, nonaktifkan tahun ajaran aktif sebelumnya dalam 1 transaksi. |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/users` & `/:id` | `ADMIN` | Manajemen akun, reset password, toggle `is_active` (jika diubah ke `false`, langsung revoke seluruh `refresh_tokens` user tersebut). Normalisasi `.trim().toLowerCase()` pada `username` & `email`, konversi `'' -> null` pada field opsional. |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/teachers` & `/:id` | Read: Auth; Write: `ADMIN` | CRUD Guru / Konselor (`nip` optional `'' -> null`). |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/students` & `/:id` | Read: `ADMIN`, `COUNSELOR`, `HOMEROOM_TEACHER` (scoped); Write: `ADMIN` | CRUD Siswa (`nis` wajib unik, `nisn` optional `'' -> null`). |
| `GET` / `POST` / `PATCH` / `DELETE` | `/api/v1/classrooms` & `/:id` | Read: Auth (scoped); Write: `ADMIN` | CRUD Kelas per `academic_year_id`. |
| `GET` / `POST` / `PATCH` | `/api/v1/students/:studentId/class-histories` | Read: `ADMIN`, `COUNSELOR`, `HOMEROOM_TEACHER` (scoped); Write: `ADMIN` | Pencatatan riwayat kelas siswa (otomatis menutup `end_date` riwayat aktif sebelumnya saat mutasi/naik kelas). |

### Slice 3 — Core BK: Counseling Cases (`src/modules/cases/`)
| Method | Endpoint | Role | Deskripsi & Catatan Penting |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/cases` | `ADMIN`, `COUNSELOR`, `HOMEROOM_TEACHER` (scoped) | Pagination + filter `status_id`, `priority_id`, `category_id`, `counselor_id`, `student_id`, `date_from`, `date_to`, `search` (`case_number`, `title`, nama siswa). |
| `GET` | `/api/v1/cases/:id` | `ADMIN`, `COUNSELOR`, `HOMEROOM_TEACHER` (scoped) | Detail kasus + ringkasan siswa, konselor, kategori, prioritas, status, dan jumlah sesi/catatan/tindak lanjut/lampiran. |
| `POST` | `/api/v1/cases` | `ADMIN`, `COUNSELOR`, `HOMEROOM_TEACHER` | **Dilindungi 3 lapis anti-spam** (Rate limit + `Idempotency-Key` + Short-window deduplication). Auto-generate `case_number` format `BK-YYYY-XXXX` secara aman dari race condition (PostgreSQL sequence / retry on `23505`), status awal wajib `OPEN`, trigger notifikasi ke `counselor_id`. |
| `PATCH` | `/api/v1/cases/:id` | `ADMIN`, `COUNSELOR` | Update metadata kasus (tidak mengganti status — perubahan status lewat endpoint khusus). |
| `PATCH` | `/api/v1/cases/:id/status` | `ADMIN`, `COUNSELOR` | Validasi state machine kasus (Bagian 5.1); isi `resolution_date` otomatis saat `RESOLVED`. |
| `DELETE` | `/api/v1/cases/:id` | `ADMIN`, `COUNSELOR` | Soft delete kasus (cek relasi aktif sesuai Bagian 7). |

### Slice 4 — Appointments & Notifications (`src/modules/appointments/`, `notifications/`)
| Method | Endpoint | Role | Deskripsi & Catatan Penting |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/appointments` | All Auth (scoped per role) | Filter `date_from`, `date_to`, `counselor_id`, `student_id`, `status_id`. `STUDENT` hanya melihat miliknya sendiri. |
| `GET` | `/api/v1/appointments/:id` | All Auth (anti-IDOR) | Detail janji temu; tolak `403` jika bukan pemilik/berwenang. |
| `POST` | `/api/v1/appointments` | `ADMIN`, `COUNSELOR`, `STUDENT` | **Dilindungi 3 lapis anti-spam**. Validasi `end_time > start_time` & **overlap check** pada `(counselor_id, appointment_date)` untuk status aktif (`SCHEDULED`, `CONFIRMED`): kondisi bentrok `existing.start_time < new.end_time AND existing.end_time > new.start_time` → `409 SCHEDULE_CONFLICT`. Trigger notifikasi ke konselor/siswa. |
| `PATCH` | `/api/v1/appointments/:id` | `ADMIN`, `COUNSELOR` | Reschedule tanggal/jam (wajib ulangi overlap check) + notifikasi perubahan jadwal. |
| `PATCH` | `/api/v1/appointments/:id/status` | `ADMIN`, `COUNSELOR`, `STUDENT` (cancel only) | Validasi state machine janji temu (Bagian 5.2) + trigger notifikasi. |
| `GET` | `/api/v1/notifications` | All Auth (own only) | Filter `?is_read=false`, urut `create_at DESC`, sertakan `meta.unreadCount`. |
| `PATCH` | `/api/v1/notifications/:id/read` | All Auth (own only) | Set `is_read = true`, `read_at = NOW()`. |
| `PATCH` | `/api/v1/notifications/read-all` | All Auth (own only) | Tandai seluruh notifikasi milik user aktif sebagai terbaca. |

### Slice 5 — Sessions, Confidential Notes, Followups & Attachments (`src/modules/cases/` atau sub-modul)
| Method | Endpoint | Role | Deskripsi & Catatan Penting |
| :---: | :--- | :--- | :--- |
| `GET` / `POST` | `/api/v1/cases/:caseId/sessions` | Read: `ADMIN`, `COUNSELOR`, `HOMEROOM_TEACHER` (scoped); Write: `ADMIN`, `COUNSELOR` | `session_number` auto-increment per kasus (atau eksplisit `> 0`, unik per kasus). Membuat sesi pertama pada kasus berstatus `OPEN` dapat otomatis memindahkan status kasus ke `IN_PROGRESS` dalam transaksi yang sama. |
| `PATCH` / `DELETE` | `/api/v1/sessions/:id` | `ADMIN`, `COUNSELOR` | Update/soft-delete sesi konseling. |
| `GET` / `POST` | `/api/v1/cases/:caseId/notes` | Read: sesuai Bagian 3.3; Write: `ADMIN`, `COUNSELOR` | `is_confidential` default `true`. Untuk `HOMEROOM_TEACHER`, wajib query via `CounselingNote.scope('publicOnly')`. |
| `PATCH` / `DELETE` | `/api/v1/notes/:id` | `ADMIN` (policy), `COUNSELOR` (pemilik) | Edit/soft-delete catatan. |
| `GET` / `POST` | `/api/v1/cases/:caseId/followups` | Read: `ADMIN`, `COUNSELOR`, `HOMEROOM_TEACHER` (scoped); Write: `ADMIN`, `COUNSELOR` | Mencatat tindak lanjut & `next_followup_date`. |
| `PATCH` / `DELETE` | `/api/v1/followups/:id` | `ADMIN`, `COUNSELOR` | Update evaluasi / `is_completed` / soft-delete. |
| `GET` / `POST` | `/api/v1/cases/:caseId/attachments` | Read: `ADMIN`, `COUNSELOR`, `HOMEROOM_TEACHER` (scoped); Write: `ADMIN`, `COUNSELOR` | `multipart/form-data`, maks ukuran `5 MB`, whitelist MIME + verifikasi *magic bytes* (PDF, PNG, JPEG, DOCX), simpan nama file pakai `crypto.randomUUID()` di folder non-publik. |
| `GET` | `/api/v1/attachments/:id/download` | `ADMIN`, `COUNSELOR`, `HOMEROOM_TEACHER` (scoped) | Endpoint terproteksi (anti-IDOR), set `Content-Disposition: attachment` & `X-Content-Type-Options: nosniff`. |
| `DELETE` | `/api/v1/attachments/:id` | `ADMIN`, `COUNSELOR` | Soft delete metadata di DB (file fisik diarsipkan/dibersihkan terpisah). |

### Slice 6 — Dashboard Summary & Reports (`src/modules/dashboard/`, `reports/`)
| Method | Endpoint | Role | Deskripsi & Catatan Penting |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/dashboard/summary` | `ADMIN`, `COUNSELOR`, `HOMEROOM_TEACHER` | KPI ringkas (sesuai Mockup 1 `docs/03`): `active_cases_count`, `urgent_cases_count`, `today_appointments`, `pending_followups_count`, `priority_cases` (top 5). |
| `GET` | `/api/v1/reports/cases` | `ADMIN`, `COUNSELOR` | Filter `academic_year_id`, `date_from`, `date_to`, `category_id`; mengembalikan agregasi per kategori, status, prioritas, dan tren bulanan untuk Chart.js di Frontend. |

---

## 7. App-Layer Soft-Delete Integrity Rules (`409 RESOURCE_IN_USE`)

Karena soft delete (`UPDATE ... SET delete_at = NOW()`) tidak memicu constraint `ON DELETE RESTRICT` di PostgreSQL, Service layer **wajib** memeriksa keberadaan baris aktif (`delete_at IS NULL`) berikut sebelum memanggil `model.destroy()`:

| Resource yang Akan Diarsipkan | Relasi Aktif yang Memblokir (`409 RESOURCE_IN_USE`) |
| :--- | :--- |
| **Lookup Tables** (`roles`, `genders`, `academic_years`, `counseling_categories`, `case_statuses`, `case_priorities`, `counseling_methods`) | Masih dipakai oleh baris aktif di tabel child (`users`, `teachers`, `students`, `classrooms`, `counseling_cases`, `counseling_appointments`, `counseling_sessions`) |
| **`users`** | Masih menjadi `user_id` aktif pada `teachers` / `students` *(rekomendasi operasional: gunakan `is_active = false` untuk menonaktifkan akun, bukan arsip permanen)* |
| **`teachers`** | Masih menjadi `counselor_id` pada kasus/jadwal aktif (`OPEN`, `IN_PROGRESS`, `MONITORING`, `SCHEDULED`, `CONFIRMED`) |
| **`students`** | Masih memiliki kasus aktif (`OPEN`, `IN_PROGRESS`, `MONITORING`) atau jadwal aktif (`SCHEDULED`, `CONFIRMED`) |
| **`classrooms`** | Masih memiliki `student_class_histories` aktif (`end_date IS NULL AND delete_at IS NULL`) |
| **`counseling_cases`** | Masih memiliki `counseling_sessions`, `counseling_notes`, `counseling_followups`, atau `counseling_attachments` aktif *(atau arsip dilakukan secara eksplisit setelah berstatus `CLOSED`)* |

---

## 8. Deferred Index Optimizations (Reminder Fase 3)
Saat mengimplementasikan Slice 3, Slice 4, dan Slice 5, setiap query list & overlap check wajib diuji dengan `EXPLAIN ANALYZE` di Beekeeper Studio merujuk daftar checklist di [02-database-and-flowchart.md](./02-database-and-flowchart.md) sebelum menambahkan migration index komposit baru.
