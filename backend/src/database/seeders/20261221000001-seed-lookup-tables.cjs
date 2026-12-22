'use strict';

const ROLES = [
  {
    name: 'ADMIN',
    description: 'Administrator sistem dengan akses penuh konfigurasi dan manajemen data',
  },
  {
    name: 'COUNSELOR',
    description: 'Guru Bimbingan Konseling yang menangani kasus, jadwal, sesi, dan catatan rahasia',
  },
  {
    name: 'HOMEROOM_TEACHER',
    description: 'Wali kelas yang melaporkan kasus dan memantau perkembangan siswa binaannya',
  },
  {
    name: 'STUDENT',
    description: 'Siswa yang dapat mengajukan dan memantau jadwal konseling',
  },
];

const GENDERS = [
  { name: 'Laki-laki', description: 'Jenis kelamin laki-laki' },
  { name: 'Perempuan', description: 'Jenis kelamin perempuan' },
];

const ACADEMIC_YEARS = [
  {
    name: '2025/2026',
    start_date: '2025-07-01',
    end_date: '2026-06-30',
    is_active: false,
  },
  {
    name: '2026/2027',
    start_date: '2026-07-01',
    end_date: '2027-06-30',
    is_active: true,
  },
];

const COUNSELING_CATEGORIES = [
  {
    name: 'Akademik',
    description: 'Permasalahan belajar, motivasi, capaian nilai, dan strategi belajar siswa',
  },
  {
    name: 'Pribadi',
    description: 'Permasalahan emosional, kepercayaan diri, kesehatan mental, dan pengembangan diri',
  },
  {
    name: 'Sosial',
    description: 'Permasalahan relasi pertemanan, perundungan, adaptasi lingkungan, dan keluarga',
  },
  {
    name: 'Karir',
    description: 'Perencanaan minat bakat, pemilihan jurusan, perguruan tinggi, dan rencana karir',
  },
  {
    name: 'Kedisiplinan',
    description: 'Pelanggaran tata tertib, kehadiran, dan pembinaan perilaku sekolah',
  },
];

const CASE_STATUSES = [
  {
    name: 'OPEN',
    description: 'Kasus atau janji temu baru masuk dan menunggu penanganan awal',
  },
  {
    name: 'IN_PROGRESS',
    description: 'Kasus sedang dalam proses penanganan atau sesi konseling aktif',
  },
  {
    name: 'MONITORING',
    description: 'Kasus dalam tahap pemantauan dan tindak lanjut berkala',
  },
  {
    name: 'RESOLVED',
    description: 'Kasus telah terselesaikan dengan hasil yang memadai',
  },
  {
    name: 'CLOSED',
    description: 'Kasus ditutup dan diarsipkan secara administratif',
  },
];

const CASE_PRIORITIES = [
  {
    name: 'LOW',
    level: 1,
    description: 'Prioritas rendah, dapat dijadwalkan secara reguler',
  },
  {
    name: 'MEDIUM',
    level: 2,
    description: 'Prioritas menengah, perlu penanganan terencana dalam waktu dekat',
  },
  {
    name: 'HIGH',
    level: 3,
    description: 'Prioritas tinggi, membutuhkan perhatian segera dari Guru BK',
  },
  {
    name: 'URGENT',
    level: 4,
    description: 'Prioritas darurat, memerlukan intervensi secepat mungkin',
  },
];

const REFERRAL_SOURCES = [
  {
    name: 'Mandiri (Siswa)',
    description: 'Siswa mengajukan atau datang untuk layanan konseling atas inisiatif sendiri',
  },
  {
    name: 'Wali Kelas',
    description: 'Rujukan dari wali kelas berdasarkan pengamatan di kelas',
  },
  {
    name: 'Guru Mata Pelajaran',
    description: 'Rujukan dari guru mata pelajaran terkait kendala belajar atau sikap',
  },
  {
    name: 'Orang Tua / Wali',
    description: 'Laporan atau permintaan pendampingan dari orang tua atau wali siswa',
  },
  {
    name: 'Pihak Sekolah / Kesiswaan',
    description: 'Rujukan dari bidang kesiswaan atau tim tata tertib sekolah',
  },
];

const COUNSELING_METHODS = [
  {
    name: 'Tatap Muka Individu',
    description: 'Sesi konseling personal satu lawan satu di ruang BK',
  },
  {
    name: 'Konseling Kelompok',
    description: 'Sesi konseling bersama beberapa siswa dengan topik serupa',
  },
  {
    name: 'Mediasi',
    description: 'Pertemuan terarah untuk menyelesaikan konflik antar pihak',
  },
  {
    name: 'Home Visit',
    description: 'Kunjungan rumah untuk koordinasi langsung dengan orang tua atau wali',
  },
  {
    name: 'Konseling Daring',
    description: 'Sesi konseling jarak jauh melalui panggilan video atau pesan terjadwal',
  },
];

const SESSION_OUTCOMES = [
  {
    name: 'Observasi Awal',
    description: 'Penggalian informasi awal dan pemetaan akar permasalahan siswa',
  },
  {
    name: 'Membaik',
    description: 'Siswa menunjukkan perkembangan positif terhadap permasalahan yang dihadapi',
  },
  {
    name: 'Perlu Sesi Lanjutan',
    description: 'Dibutuhkan pertemuan konseling berikutnya untuk pendalaman atau evaluasi',
  },
  {
    name: 'Rujuk Psikolog / Pihak Ahli',
    description: 'Permasalahan memerlukan penanganan profesional di luar kewenangan BK sekolah',
  },
  {
    name: 'Tuntas',
    description: 'Tujuan konseling tercapai dan tidak memerlukan sesi tambahan',
  },
];

async function insertNameDescription(queryInterface, table, rows, transaction) {
  for (const row of rows) {
    await queryInterface.sequelize.query(
      `
      INSERT INTO ${table} (name, description)
      VALUES (:name, :description)
      ON CONFLICT DO NOTHING;
      `,
      {
        replacements: row,
        transaction,
      },
    );
  }
}

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      await insertNameDescription(queryInterface, 'roles', ROLES, transaction);
      await insertNameDescription(queryInterface, 'genders', GENDERS, transaction);

      for (const year of ACADEMIC_YEARS) {
        await queryInterface.sequelize.query(
          `
          INSERT INTO academic_years (name, start_date, end_date, is_active)
          VALUES (:name, :start_date, :end_date, :is_active)
          ON CONFLICT DO NOTHING;
          `,
          {
            replacements: year,
            transaction,
          },
        );
      }

      await insertNameDescription(
        queryInterface,
        'counseling_categories',
        COUNSELING_CATEGORIES,
        transaction,
      );
      await insertNameDescription(
        queryInterface,
        'case_statuses',
        CASE_STATUSES,
        transaction,
      );

      for (const priority of CASE_PRIORITIES) {
        await queryInterface.sequelize.query(
          `
          INSERT INTO case_priorities (name, level, description)
          VALUES (:name, :level, :description)
          ON CONFLICT DO NOTHING;
          `,
          {
            replacements: priority,
            transaction,
          },
        );
      }

      await insertNameDescription(
        queryInterface,
        'referral_sources',
        REFERRAL_SOURCES,
        transaction,
      );
      await insertNameDescription(
        queryInterface,
        'counseling_methods',
        COUNSELING_METHODS,
        transaction,
      );
      await insertNameDescription(
        queryInterface,
        'session_outcomes',
        SESSION_OUTCOMES,
        transaction,
      );
    });
  },

  async down(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      const tableSeeds = [
        ['session_outcomes', SESSION_OUTCOMES],
        ['counseling_methods', COUNSELING_METHODS],
        ['referral_sources', REFERRAL_SOURCES],
        ['case_priorities', CASE_PRIORITIES],
        ['case_statuses', CASE_STATUSES],
        ['counseling_categories', COUNSELING_CATEGORIES],
        ['academic_years', ACADEMIC_YEARS],
        ['genders', GENDERS],
        ['roles', ROLES],
      ];

      for (const [table, rows] of tableSeeds) {
        const names = rows.map((row) => row.name);
        await queryInterface.sequelize.query(
          `DELETE FROM ${table} WHERE name IN (:names);`,
          {
            replacements: { names },
            transaction,
          },
        );
      }
    });
  },
};
