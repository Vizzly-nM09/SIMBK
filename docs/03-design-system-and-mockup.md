# 03. Design System (Anti-Slop / UI/UX Pro Max) & System Mockup

Domain **Bimbingan Konseling (BK)** itu unik: sistem ini digunakan setiap hari oleh Guru BK untuk menangani data psikologis dan masalah sensitif siswa. Desainnya **tidak boleh** berisik, norak, atau terasa seperti template AI generik.

---

## 1. Prinsip Desain: "Calm Clinical Editorial"
1. **Tenang & Terpercaya (*Low Visual Noise*):** Permukaan bersih dengan kontras yang nyaman dibaca berjam-jam, tanpa warna neon atau gradasi berlebihan.
2. **Kejelasan Hierarki Informasi:** Guru BK harus langsung tahu dalam 3 detik: *Kasus prioritas tinggi mana yang belum ditangani? Siapa jadwal konseling jam 10 ini?*
3. **Privacy-First UX:** Data bertanda `is_confidential` wajib memiliki pembeda visual (badge gembok + permukaan bernuansa *amber/stone* lembut + tombol *reveal/hide* opsional saat layar dilihat orang lain).
4. **Zero AI-Slop Checklist:**
   - Tidak ada gradasi ungu-biru (*indigo-to-purple*) di tombol/header.
   - Tidak ada animasi melayang yang mengganggu fokus kerja.
   - Gunakan border tipis (`1px solid`) alih-alih `shadow-xl` di setiap kartu.
   - Tabel data punya *tabular numbers* (`tabular-nums`) untuk NIS, jam, dan nomor kasus agar sejajar rapi.

---

## 2. Design Tokens (Tailwind CSS Configuration)

### A. Palet Warna (Semantic Tokens)
| Peran | Nama Token | Hex / Tailwind | Penggunaan |
| :--- | :--- | :--- | :--- |
| **Canvas / Background** | `bg-canvas` | `#F8F9FA` (`stone-50`) | Latar utama aplikasi agar mata tidak lelah |
| **Surface / Card** | `bg-surface` | `#FFFFFF` | Kartu, tabel, modal, sidebar |
| **Border Subtle** | `border-subtle` | `#E5E7EB` (`zinc-200`) | Pemisah kartu & baris tabel |
| **Text Primary** | `text-primary` | `#18181B` (`zinc-900`) | Judul, isi utama |
| **Text Secondary** | `text-muted` | `#52525B` (`zinc-600`) | Label, metadata, timestamp |
| **Primary Accent** | `brand-teal` | `#0F766E` (`teal-700`) | Tombol aksi utama, menu aktif (memberi kesan tenang & empatik) |
| **Primary Hover** | `brand-teal-hover` | `#115E59` (`teal-800`) | Hover state tombol utama |
| **Urgent / High Priority** | `status-danger` | `#BE123C` (`rose-700`) + bg `rose-50` | Kasus prioritas Urgent / jatuh tempo terlewat |
| **Warning / Confidential** | `status-amber` | `#B45309` (`amber-700`) + bg `amber-50` | Status Monitoring, badge Catatan Rahasia |
| **Success / Resolved** | `status-success` | `#15803D` (`emerald-700`) + bg `emerald-50` | Kasus selesai, janji temu terkonfirmasi |

### B. Tipografi
- **UI & Body Font:** `Plus Jakarta Sans` atau `Inter` (bersih, sangat terbaca di ukuran 14px).
- **Monospace (Nomor Kasus, NIS, Jam):** `JetBrains Mono` atau `font-mono tabular-nums`.
- **Skala Ukuran:**
  - Page Title: `24px / font-semibold / tracking-tight`
  - Section Title: `16px / font-semibold`
  - Body / Table Cell: `14px / leading-relaxed`
  - Metadata / Badge: `12px / font-medium`

### C. Spacing, Radius & Komponen Wajib
- **Radius:** `rounded-lg` (8px) untuk kartu & input, `rounded-md` (6px) untuk tombol, `rounded-full` khusus untuk status pill & avatar.
- **Density:** Gunakan *comfortable density* (`px-4 py-3` pada cell tabel) agar tabel 6-7 kolom tetap lega.
- **State Wajib di Setiap Komponen:**
  - *Skeleton Loader* berbentuk persis seperti konten aslinya (bukan spinner kecil di tengah layar kosong).
  - *Empty State* informatif: ikon tipis + kalimat jelas + 1 tombol CTA ("Belum ada sesi konseling. Catat sesi pertama").
  - *Toast Notification* di kanan bawah untuk konfirmasi aksi CRUD.

---

## 3. Gambaran Mockup Sistem (Wireframe)

### Mockup 1: Dashboard Guru BK (`/dashboard`)
```text
+-----------------------------------------------------------------------------------+
| [SIMBK]  |  Dashboard                                [Search Cmd+K]  [Bell 3] [BK]|
+----------+------------------------------------------------------------------------+
|          |  Selamat pagi, Ibu Sari (Guru BK)               [ + Buat Kasus Baru ]  |
| NAVIGASI |  Semester Ganjil 2026/2027                                             |
|          |                                                                        |
| > Dashb. |  +------------------+ +------------------+ +------------------+ +----+ |
|   Kasus  |  | Kasus Aktif      | | Prioritas Urgent | | Jadwal Hari Ini  | |Tind| |
|   Jadwal |  | 18               | | 3                | | 4 Sesi           | |5   | |
|   Siswa  |  | +2 minggu ini    | | Perlu atensi     | | Berikut: 10:00   | |Jat.| |
|   Kelas  |  +------------------+ +------------------+ +------------------+ +----+ |
|   Laporan|                                                                        |
|          |  +----------------------------------------+ +------------------------+ |
| MASTER   |  | KASUS MEMBUTUHKAN TINDAKAN             | | JADWAL HARI INI        | |
|   Refer. |  |----------------------------------------| |------------------------| |
|   Pengg. |  | BK-2026-041 | Andi P. (XI IPA 2)       | | 09:00 - 09:45          | |
|          |  | [URGENT] [Akademik]    Status: OPEN    | | Rina W. (X IPS 1)      | |
|          |  |----------------------------------------| | Ruang BK 1  [Selesai]  | |
|          |  | BK-2026-039 | Dimas R. (XII IPS 1)     | |------------------------| |
|          |  | [HIGH]   [Sosial]      Status: MONIT.  | | 10:00 - 10:45  (Next)  | |
|          |  |----------------------------------------| | Andi P. (XI IPA 2)     | |
|          |  | BK-2026-038 | Nadia K. (X IPA 3)       | | Ruang BK 1  [Mulai ->] | |
|          |  | [MEDIUM] [Pribadi]     Status: IN PROG | |                        | |
|          |  +----------------------------------------+ +------------------------+ |
+----------+------------------------------------------------------------------------+
```

### Mockup 2: Case Workspace — Halaman Detail Kasus (`/dashboard/cases/[id]`)
Halaman paling penting di SIMBK. Menggunakan pola **2-Column Workspace**: konten kronologis di kiri, metadata & aksi cepat di kanan.

```text
+-----------------------------------------------------------------------------------+
| <- Kembali ke Daftar Kasus       BK-2026-041                    [Ubah Status v]   |
| Penurunan Kehadiran & Motivasi Belajar — Andi Pratama                             |
+-----------------------------------------------------------------------------------+
| [Ringkasan]  [Sesi (2)]  [Catatan Rahasia (1) 🔒]  [Tindak Lanjut (1)]  [Berkas]  |
+------------------------------------------------------+----------------------------+
| TIMELINE SESI KONSELING           [+ Catat Sesi]     | INFORMASI KASUS            |
|                                                      |                            |
|  o  Sesi #2 — 18 Des 2026 (10:00 - 10:45)            | Status     : [IN_PROGRESS] |
|  |  Metode: Tatap Muka Individu | Ruang BK 1         | Prioritas  : [URGENT]      |
|  |  Hasil : Perlu Sesi Lanjutan                      | Kategori   : Akademik      |
|  |  Ringkasan: Siswa mulai terbuka mengenai kendala  | Rujukan    : Wali Kelas    |
|  |  pembagian waktu di rumah...                      | Konselor   : Ibu Sari      |
|  |                                                   | Tgl Lapor  : 10 Des 2026   |
|  o  Sesi #1 — 12 Des 2026 (13:00 - 13:30)            |                            |
|     Metode: Tatap Muka Individu | Ruang BK 1         | PROFIL SINGKAT SISWA       |
|     Hasil : Observasi Awal                           | Andi Pratama               |
|                                                      | NIS: 20240112 | XI IPA 2   |
| +--------------------------------------------------+ | Wali Kelas: Pak Budi       |
| | 🔒 CATATAN RAHASIA (Hanya terlihat oleh Anda)    | | Ortu: Bpk. Hendra          |
| | [Tampilkan Isi Catatan] (Blur default u/ privasi)| | Telp: 0812-xxxx-xxxx       |
| +--------------------------------------------------+ | [Lihat Riwayat Siswa ->]   |
+------------------------------------------------------+----------------------------+
```

### Mockup 3: Portal Siswa (`/student`)
Untuk role `STUDENT`, tampilannya sengaja dibuat jauh lebih ringan, ramah, dan bebas jargon administratif:
- **Header Ringkas:** Sapaan + tombol besar **"Ajukan Jadwal Konseling"**.
- **Kartu Jadwal Mendatang:** Tanggal, jam, nama Guru BK, lokasi ruangan, dan status (Menunggu Konfirmasi / Dikonfirmasi).
- **Riwayat Janji Temu:** Daftar sesi yang sudah diikuti (tanpa menampilkan catatan rahasia konselor).