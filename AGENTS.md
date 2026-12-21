# AGENTS.md — Engineering Guardrails & Learning Protocol (SIMBK)

Dokumen ini adalah kontrak kerja antara **Developer (Kamu)** dan **AI Coding Assistant** (Opencode / Antigravity IDE). Tujuannya dua: mencegah *over-engineering* (AI slop) dan memastikan kamu membangun *muscle memory* sebagai Software Engineer.

---

## 1. Project Context & Tech Stack (Single Source of Truth)
- **Domain:** Sistem Informasi Manajemen Bimbingan Konseling (SIMBK).
- **OS & Tooling:** Linux Mint Cinnamon 22.3, Podman (local container), Beekeeper Studio, Node.js, Antigravity IDE, Opencode.
- **Backend:** Node.js, Express.js (REST API), Sequelize ORM, PostgreSQL (`pg`), Zod (validasi), `argon2` atau `bcrypt` (password hash), JWT (Access + Refresh token).
- **Frontend:** Next.js (App Router, TypeScript), Tailwind CSS.
- **Hard Database Constraints:**
  - Wajib 3 kolom timestamp: `create_at`, `update_at`, `delete_at` (ejaan persis, tipe `TIMESTAMPTZ`).
  - **DILARANG** menggunakan tipe `ENUM` di PostgreSQL. Semua opsi/status wajib menggunakan *Lookup Table* + `FOREIGN KEY`.
  - **Wajib Soft Delete** melalui `delete_at` (paranoia mode di Sequelize). Jangan pernah lakukan `DELETE` permanen untuk data operasional.

---

## 2. Anti-Over-Engineering Rules (Strict Guardrails)
AI Assistant **WAJIB** mematuhi batasan berikut:

1. **YAGNI (You Aren't Gonna Need It):**
   - DILARANG menambahkan Microservices, Kafka, RabbitMQ, Redis (kecuali saat fase optimasi *rate-limit/cache* disetujui), GraphQL, atau Kubernetes. Gunakan **Modular Monolith**.
   - DILARANG membuat abstraksi generik berlebihan (misalnya `BaseAbstractRepositoryFactoryAdapter`) untuk CRUD sederhana. Cukup pola standar: `routes -> controllers -> services -> models`.
2. **No Speculative Dependencies:**
   - Sebelum menyarankan *package* npm baru, jelaskan alasannya. Jangan instal library besar hanya untuk fungsi yang bisa ditulis dalam 15 baris kode native Node.js/JS.
3. **KISS & Small Diffs:**
   - Kerjakan satu fitur atau satu *vertical slice* dalam satu waktu. Jangan merombak file yang tidak berkaitan dengan *task* aktif.
4. **Explicit Over Magic:**
   - Semua *migration* database wajib tertulis eksplisit (jangan pakai `sequelize.sync({ alter: true })` di luar eksperimen awal—biasakan pakai *versioned migrations*!).
   - Semua validasi input wajib eksplisit memakai schema (misalnya Zod) di layer middleware/controller sebelum menyentuh database.
5. **No Silent Failures:**
   - Jangan pernah menelan error dengan `catch (e) {}` kosong. Gunakan centralized Express error handler dengan format respons JSON yang konsisten.

---

## 3. Anti-Slop UI/UX Rules (Frontend)
Saat membangun antarmuka Next.js + Tailwind:
- **DILARANG** memakai gradasi ungu/biru generik khas template AI, *floating glow orbs*, atau kartu dengan *drop-shadow* berlebihan.
- Gunakan hierarki tipografi yang tegas, *whitespace* lega, warna netral hangat (*slate/stone*), dan satu warna aksen fungsional.
- Setiap halaman wajib memiliki 4 state nyata: **Loading (Skeleton)**, **Empty State** (dengan aksi yang jelas), **Error State** (dengan tombol *retry*), dan **Data State**.
- Prioritaskan data sensitif BK (catatan rahasia / `is_confidential`) dengan indikator visual yang jelas dan perlindungan akses.

---

## 4. Software Engineer Learning Rules (Mode Mentoring)
Karena proyek ini bertujuan untuk latihan menjadi Software Engineer yang tangguh, terapkan aturan interaksi berikut saat memakai Opencode / Antigravity:

### A. Aturan "Plan Before Code"
Sebelum menulis kode untuk fitur baru, minta AI membuat rencana singkat maksimal 10 baris:
- Endpoint / Komponen apa yang dibuat?
- Tabel apa yang disentuh?
- Edge case apa yang mungkin terjadi? (misal: jadwal konseling bentrok, user menghapus kelas yang masih punya siswa).

### B. Aturan "No Blind Copy-Paste"
- Untuk **boilerplate** (konfigurasi ESLint, migration repetitif, tipe DTO): AI boleh generate penuh.
- Untuk **core business logic** (autentikasi, RBAC, deteksi jadwal bentrok, pembuatan `case_number` otomatis, query analitik laporan):
  - Minta AI memberikan **pseudocode + signature fungsi + test cases** dulu.
  - Kamu tulis implementasinya sendiri, lalu minta AI melakukan **Code Review** layaknya Senior Engineer (cek N+1 query, race condition, validasi, keamanan).

### C. Aturan "Inspect the SQL"
- Setiap kali membuat endpoint baru dengan Sequelize, nyalakan *SQL query logging* di development.
- Copy query yang dihasilkan ke **Beekeeper Studio**, jalankan `EXPLAIN ANALYZE`, dan pastikan query memanfaatkan index serta tidak menghasilkan *N+1 queries*.

### D. Aturan "Git Discipline"
- Gunakan *Conventional Commits* (`feat:`, `fix:`, `refactor:`, `chore:`, `docs:`).
- Satu commit = satu perubahan logis yang bisa berjalan (jangan commit kode rusak di branch `main`).
- Biasakan membuat branch fitur (`feat/auth-jwt`, `feat/counseling-cases`) lalu merge via Pull Request atau local `--no-ff` agar terbiasa dengan workflow tim.