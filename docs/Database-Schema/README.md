# SIMBK PostgreSQL 16 Database Schema & ERD

Folder ini menyimpan referensi tunggal skema database SIMBK (konversi dari `document.mwb.xml` ke PostgreSQL 16):
- `simbk_postgresql_schema.sql` — DDL lengkap 21 tabel (9 Lookup + 5 Master + 7 Transactional).
- `document.mwb.xml` — File sumber asli MySQL Workbench.
- `erd-batch1-batch2.png` — Visualisasi relasi tabel Lookup (Batch 1) & Master (Batch 2).
- `erd-batch3.jpg` — Visualisasi relasi tabel Transactional (Batch 3) terhadap Master & Lookup.

---

## 1. ERD Visual: Batch 1 (Lookup) & Batch 2 (Master Tables)

![ERD Batch 1 & Batch 2](./erd-batch1-batch2.png)

```mermaid
erDiagram
    roles ||--o{ users : "fk_users_roles (RESTRICT)"
    genders |o--o{ teachers : "fk_teachers_genders (RESTRICT)"
    users |o--o| teachers : "fk_teachers_users (RESTRICT)"
    genders |o--o{ students : "fk_students_genders (RESTRICT)"
    users |o--o| students : "fk_students_users (RESTRICT)"
    academic_years ||--o{ classrooms : "fk_classrooms_academic_years (RESTRICT)"
    teachers |o--o{ classrooms : "fk_classrooms_teachers (SET NULL)"
    students ||--o{ student_class_histories : "fk_class_histories_students (RESTRICT)"
    classrooms ||--o{ student_class_histories : "fk_class_histories_classrooms (RESTRICT)"
```

---

## 2. ERD Visual: Batch 3 (Transactional Tables & Relasi ke Master/Lookup)

![ERD Batch 3](./erd-batch3.jpg)

```mermaid
erDiagram
    students ||--o{ counseling_cases : "fk_cases_students (RESTRICT)"
    teachers ||--o{ counseling_cases : "fk_cases_counselor (RESTRICT)"
    users |o--o{ counseling_cases : "fk_cases_reported_by (SET NULL)"
    counseling_categories ||--o{ counseling_cases : "fk_cases_categories (RESTRICT)"
    case_statuses ||--o{ counseling_cases : "fk_cases_statuses (RESTRICT)"
    case_priorities ||--o{ counseling_cases : "fk_cases_priorities (RESTRICT)"
    referral_sources |o--o{ counseling_cases : "fk_cases_referral (SET NULL)"

    students ||--o{ counseling_appointments : "fk_appointments_students (RESTRICT)"
    teachers ||--o{ counseling_appointments : "fk_appointments_counselors (RESTRICT)"
    counseling_cases |o--o{ counseling_appointments : "fk_appointments_cases (SET NULL)"
    case_statuses ||--o{ counseling_appointments : "fk_appointments_status (RESTRICT)"

    counseling_cases ||--o{ counseling_sessions : "fk_sessions_cases (RESTRICT)"
    teachers ||--o{ counseling_sessions : "fk_sessions_counselors (RESTRICT)"
    counseling_methods ||--o{ counseling_sessions : "fk_sessions_methods (RESTRICT)"
    session_outcomes |o--o{ counseling_sessions : "fk_sessions_outcomes (SET NULL)"

    counseling_cases ||--o{ counseling_notes : "fk_notes_cases (RESTRICT)"
    counseling_sessions |o--o{ counseling_notes : "fk_notes_sessions (SET NULL)"
    teachers ||--o{ counseling_notes : "fk_notes_counselors (RESTRICT)"

    counseling_cases ||--o{ counseling_followups : "fk_followups_cases (RESTRICT)"
    counseling_sessions |o--o{ counseling_followups : "fk_followups_sessions (SET NULL)"
    teachers ||--o{ counseling_followups : "fk_followups_counselors (RESTRICT)"

    counseling_cases ||--o{ counseling_attachments : "fk_attachments_cases (RESTRICT)"
    counseling_sessions |o--o{ counseling_attachments : "fk_attachments_sessions (SET NULL)"
    users ||--o{ counseling_attachments : "fk_attachments_users (RESTRICT)"

    users ||--o{ notifications : "fk_notifications_users (RESTRICT)"
```

---

## 3. Catatan Adaptasi Penting MySQL (`.mwb`) → PostgreSQL 16
1. **Tanpa `ENUM`:** Seluruh pilihan/status disimpan di 9 Lookup Tables dengan `FOREIGN KEY`.
2. **Audit & Soft Delete Wajib:** Semua 21 tabel memakai `create_at`, `update_at`, `delete_at` (`TIMESTAMPTZ`), dengan trigger `BEFORE UPDATE` `set_update_at()`.
3. **Partial Unique Index (`WHERE delete_at IS NULL`):** Memastikan data yang sudah di-*soft-delete* tidak memblokir pendaftaran ulang data aktif baru.
4. **Case-Insensitive Identity (`users`):** Karena PostgreSQL bersifat *case-sensitive* (berbeda dari `utf8mb4_0900_ai_ci` MySQL), index unik `uq_users_username` dan `uq_users_email` memakai `LOWER(username)` dan `LOWER(email)` disertai normalisasi `.trim().toLowerCase()` di layer aplikasi.
5. **DB-Level Sanity `CHECK` Constraints (Batch 3):** Selain `CHECK (file_size >= 0)` pada `counseling_attachments`, PostgreSQL juga menjaga `chk_appointments_time_range (end_time > start_time)`, `chk_sessions_time_range (start_time IS NULL OR end_time IS NULL OR end_time > start_time)`, dan `chk_sessions_number_positive (session_number > 0)`.
6. **Status Janji Temu pada `case_statuses`:** Mengikuti relasi `.mwb` (`counseling_appointments.status_id -> case_statuses.id`), seeder Batch 3 menambahkan 4 status janji temu (`SCHEDULED`, `CONFIRMED`, `CANCELLED`, `COMPLETED`) tanpa mengubah 5 status kasus Batch 1 (`OPEN`, `IN_PROGRESS`, `MONITORING`, `RESOLVED`, `CLOSED`).
