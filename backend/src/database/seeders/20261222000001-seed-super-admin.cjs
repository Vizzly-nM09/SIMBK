'use strict';

const path = require('node:path');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');

dotenv.config({
  path: path.resolve(__dirname, '../../../.env'),
  quiet: true,
});

const BCRYPT_SALT_ROUNDS = 12;

function resolveAdminSeedConfig() {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const name = (process.env.SEED_ADMIN_NAME || 'Super Admin SIMBK').trim();
  const username = (process.env.SEED_ADMIN_USERNAME || 'admin')
    .trim()
    .toLowerCase();
  const email = (process.env.SEED_ADMIN_EMAIL || 'admin@simbk.local')
    .trim()
    .toLowerCase();
  const rawPassword = process.env.SEED_ADMIN_PASSWORD;

  if (nodeEnv === 'production' && (!rawPassword || rawPassword.trim().length < 8)) {
    throw new Error(
      'SEED_ADMIN_PASSWORD (minimum 8 characters) must be set when NODE_ENV=production',
    );
  }

  const plainPassword =
    rawPassword && rawPassword.trim().length > 0
      ? rawPassword
      : 'AdminSimbk#2026';

  return { name, username, email, plainPassword };
}

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    const adminConfig = resolveAdminSeedConfig();
    const passwordHash = await bcrypt.hash(
      adminConfig.plainPassword,
      BCRYPT_SALT_ROUNDS,
    );

    await queryInterface.sequelize.transaction(async (transaction) => {
      const [roles] = await queryInterface.sequelize.query(
        `
        SELECT id
        FROM roles
        WHERE name = 'ADMIN' AND delete_at IS NULL
        LIMIT 1;
        `,
        { transaction },
      );

      if (!Array.isArray(roles) || roles.length === 0) {
        throw new Error(
          "Role 'ADMIN' was not found in roles table. Ensure Batch 1 lookup seeder has run.",
        );
      }

      const adminRoleId = roles[0].id;

      await queryInterface.sequelize.query(
        `
        INSERT INTO users (role_id, name, username, email, password, is_active)
        VALUES (:role_id, :name, :username, :email, :password, TRUE)
        ON CONFLICT DO NOTHING;
        `,
        {
          replacements: {
            role_id: adminRoleId,
            name: adminConfig.name,
            username: adminConfig.username,
            email: adminConfig.email,
            password: passwordHash,
          },
          transaction,
        },
      );
    });
  },

  async down(queryInterface) {
    const username = (process.env.SEED_ADMIN_USERNAME || 'admin')
      .trim()
      .toLowerCase();

    await queryInterface.sequelize.transaction(async (transaction) => {
      await queryInterface.sequelize.query(
        'DELETE FROM users WHERE LOWER(username) = LOWER(:username);',
        {
          replacements: { username },
          transaction,
        },
      );
    });
  },
};
