# 04. Production Readiness & Pre-Deployment Engineering Guide

Banyak aplikasi terlihat berjalan mulus di `localhost`, tapi langsung tumbang atau bobol saat dipakai publik. Dokumen ini merangkum konsep *Software Engineering* yang wajib kamu pahami dan terapkan sebelum aplikasi siap di-*deploy*.

---

## 1. Traffic Control & Edge Architecture

### A. Reverse Proxy & Load Balancer (Nginx / Caddy)
Jangan pernah mengekspos port Express (`:4000`) atau Next.js (`:3000`) langsung ke internet. Letakkan **Reverse Proxy** di depan keduanya:
```text
Internet (HTTPS :443)
        │
        ▼
[ Reverse Proxy / Load Balancer: Caddy atau Nginx ]
   ├── TLS/SSL Termination (HTTPS otomatis)
   ├── Compression (Gzip / Brotli)
   ├── Static Asset Caching & Max Body Size Limit (misal 10MB)
   ├── /api/*  ──────────► Backend Pool (Express Instance 1, 2, ...)
   └── /*      ──────────► Frontend (Next.js App Router)
```
- **Kapan butuh Load Balancer?** Saat trafik tinggi atau butuh *Zero-Downtime Deployment*, kamu menjalankan minimal 2 instance Backend di belakang Nginx (`upstream backend_pool`) agar saat 1 instance di-restart untuk update kode, request tetap dilayani instance lainnya.
- **Penting untuk Express:** Aktifkan `app.set('trust proxy', 1)` agar Express membaca IP asli klien dari header `X-Forwarded-For` (krusial agar *rate limiter* tidak memblokir IP reverse proxy!).

### B. Rate Limiting & Abuse Protection
Lindungi API dengan `express-rate-limit` (skala kecil pakai in-memory; skala multi-instance pakai Redis store):
- **Global API Limiter:** misal `100 request / menit / IP`.
- **Auth Limiter (Ketat):** khusus `POST /api/v1/auth/login`, batasi `5-10 percobaan / 15 menit / IP+email` untuk mencegah *brute-force attack*.
- **Upload Limiter:** batasi endpoint `counseling_attachments` agar disk server tidak dipenuhi spam file.

---

## 2. Keamanan Aplikasi (Security Hardening — Khusus Data Sensitif BK)

1. **HTTP Security Headers (`helmet`):**
   - Aktifkan `helmet()` di Express untuk mengatur `X-Content-Type-Options`, `X-Frame-Options`, `Strict-Transport-Security`, dll.
2. **Strict CORS Policy:**
   - **JANGAN** pakai `cors({ origin: '*' })` di production, terlebih saat memakai Cookie (`credentials: true`).
   - Whitelist domain frontend secara eksplisit dari environment variable (`CORS_ORIGIN=https://simbk.sekolah.sch.id`).
3. **Password & Session Hygiene:**
   - Hash password dengan `argon2id` atau `bcrypt` (cost factor minimal `12`).
   - Refresh token disimpan di cookie dengan flag: `HttpOnly`, `Secure` (HTTPS only), `SameSite=Lax` atau `Strict`.
   - Implementasi **Refresh Token Rotation** atau simpan hash refresh token di DB agar sesi bisa di-*revoke* saat logout atau akun dinonaktifkan (`is_active = false`).
4. **IDOR Prevention (Insecure Direct Object Reference):**
   - Jangan hanya cek *"apakah user sudah login?"*. Selalu cek kepemilikan data di Service layer!
   - Contoh: Siswa A tidak boleh bisa mengakses `GET /api/v1/appointments/99` milik Siswa B hanya dengan mengganti angka ID di URL.
   - Catatan dengan `is_confidential = true` wajib difilter di level query SQL/Service, bukan sekadar disembunyikan di UI Frontend!
5. **File Upload Security (`counseling_attachments`):**
   - Validasi ekstensi **dan** *magic bytes* (MIME type asli), bukan hanya nama file.
   - Rename file menggunakan UUID saat disimpan ke disk/object storage (jangan pakai nama asli user untuk mencegah *Path Traversal* seperti `../../etc/passwd`).
   - Jangan simpan file upload di folder publik yang bisa diakses langsung tanpa autentikasi; layani file melalui endpoint terproteksi yang mengecek izin akses terlebih dahulu.

---

## 3. Reliability, Database & Performance

1. **Database Connection Pooling:**
   - Konfigurasikan `pool` di Sequelize (`max`, `min`, `acquire`, `idle`) sesuai kapasitas RAM PostgreSQL agar tidak kehabisan koneksi saat trafik melonjak.
2. **Cegah N+1 Query & Over-fetching:**
   - Selalu gunakan `attributes: [...]` untuk memilih kolom yang dibutuhkan saja (jangan pernah ikutkan kolom `password` di query `users`, gunakan Sequelize `defaultScope` untuk mengecualikannya secara default).
   - Wajib terapkan *pagination* (dengan batas `maxLimit`, misal maksimal 100 baris per request) pada semua endpoint list.
3. **Graceful Shutdown & Health Check:**
   - Sediakan endpoint `GET /health` (liveness) dan `GET /ready` (mengecek koneksi ke PostgreSQL dengan `SELECT 1`).
   - Tangani sinyal `SIGTERM` dan `SIGINT` di `server.js`: berhenti menerima request baru, selesaikan request yang sedang berjalan, lalu tutup koneksi PostgreSQL (`sequelize.close()`) sebelum proses berhenti.
4. **Automated Backup Strategy (PostgreSQL):**
   - Data BK adalah arsip penting sekolah. Jadwalkan `pg_dump` otomatis (cron/systemd timer) harian dengan kompresi dan retensi (misal simpan 7 harian + 4 mingguan) ke lokasi terpisah dari server utama.
   - **Aturan Emas:** Backup yang tidak pernah diuji *restore*-nya sama saja dengan tidak punya backup.

---

## 4. Observability (Logging & Monitoring)

1. **Structured Logging (`pino`):**
   - Hindari `console.log()` di kode production. Gunakan JSON structured logging (`pino`) yang mencatat `requestId`, `method`, `path`, `statusCode`, `responseTimeMs`, dan `userId`.
   - **Redaction (Wajib!):** Pastikan logger menyensor (`redact`) field `password`, `authorization`, `cookie`, dan isi `note_content` agar data rahasia siswa tidak pernah bocor ke file log.
2. **Error Tracking:**
   - Integrasikan pelacakan error (misal Sentry atau self-hosted GlitchTip) agar error `500` langsung terdeteksi lengkap dengan *stack trace*.

---

## 5. Containerization & Deployment Checklist (Podman / Docker)

- [ ] Multi-stage `Containerfile` untuk Backend & Frontend (image akhir pakai `node:22-alpine` dan jalan sebagai **non-root user** `USER node`).
- [ ] Tidak ada file `.env`, credential, atau file upload yang masuk ke Git (cek `.gitignore`).
- [ ] Migrasi database dijalankan sebagai langkah eksplisit sebelum/saat deploy (`npx sequelize-cli db:migrate`), bukan `sync()`.
- [ ] Seluruh variabel environment production sudah divalidasi (JWT secret kuat minimal 32-byte random hex, `NODE_ENV=production`).
- [ ] Uji beban sederhana menggunakan `autocannon` atau `k6` di local untuk melihat respons API & penggunaan CPU/RAM.