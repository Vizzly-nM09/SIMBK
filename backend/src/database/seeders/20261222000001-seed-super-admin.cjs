'use strict';

const path = require('node:path');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');

dotenv.config({
  path: path.resolve(__dirname, '../../../.env'),
  quiet: true,
});

const BCRYPT_SALT_ROUNDS = 12;

function readOptionalEnv(key, fallback) {
  const trimmed = (process.env[key] ?? '').trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function resolveAdminSeedConfig() {
  const name = readOptionalEnv('SEED_ADMIN_NAME', 'Super Admin SIMBK');
  const username = readOptionalEnv('SEED_ADMIN_USERNAME', 'admin').toLowerCase();
  const email = readOptionalEnv(
    'SEED_ADMIN_EMAIL',
    'admin@simbk.local',
  ).toLowerCase();
  const rawPassword = process.env.SEED_ADMIN_PASSWORD ?? '';
  const trimmedPassword = rawPassword.trim();

  if (trimmedPassword.length < 8) {
    throw new Error(
      'SEED_ADMIN_PASSWORD is required and must be at least 8 non-whitespace characters.',
    );
  }

  if (rawPassword !== trimmedPassword) {
    throw new Error(
      'SEED_ADMIN_PASSWORD must not contain leading or trailing whitespace.',
    );
  }

  if (!/^[a-z0-9._-]{3,50}$/.test(username)) {
    throw new Error(
      'SEED_ADMIN_USERNAME must be 3-50 characters containing only lowercase letters, digits, dots, underscores, or hyphens.',
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('SEED_ADMIN_EMAIL must be a valid email address.');
  }

  return {
    name,
    username,
    email,
    plainPassword: trimmedPassword,
  };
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
    const username = readOptionalEnv(
      'SEED_ADMIN_USERNAME',
      'admin',
    ).toLowerCase();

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
