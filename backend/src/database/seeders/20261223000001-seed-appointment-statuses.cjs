'use strict';

const APPOINTMENT_STATUSES = [
  {
    name: 'SCHEDULED',
    description: 'Janji temu konseling telah dijadwalkan dan menunggu konfirmasi',
  },
  {
    name: 'CONFIRMED',
    description: 'Janji temu konseling telah dikonfirmasi oleh Guru BK',
  },
  {
    name: 'CANCELLED',
    description: 'Janji temu konseling dibatalkan sebelum pelaksanaan',
  },
  {
    name: 'COMPLETED',
    description: 'Janji temu konseling telah selesai dilaksanakan',
  },
];

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await queryInterface.sequelize.transaction(async (transaction) => {
      for (const status of APPOINTMENT_STATUSES) {
        await queryInterface.sequelize.query(
          `
          INSERT INTO case_statuses (name, description)
          VALUES (:name, :description)
          ON CONFLICT DO NOTHING;
          `,
          {
            replacements: status,
            transaction,
          },
        );
      }
    });
  },

  async down(queryInterface) {
    const names = APPOINTMENT_STATUSES.map((status) => status.name);

    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        'DELETE FROM case_statuses WHERE name IN (:names);',
        {
          replacements: { names },
          transaction,
        },
      );
    });
  },
};
