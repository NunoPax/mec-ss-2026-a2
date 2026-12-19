const { hashPassword } = require("../src/passwords");
const { pool } = require("../src/db");

const username = process.env.SEED_USERNAME || "estudante";
const plainPassword = process.env.SEED_PASSWORD || "password123";
const totpSecret = process.env.SEED_TOTP_SECRET || "JBSWY3DPEHPK3PXP";

async function seedUser() {
  const { password, salt } = await hashPassword(plainPassword);
  await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS totp_secret VARCHAR(128)");
  await pool.query("ALTER TABLE users ADD COLUMN IF NOT EXISTS role VARCHAR(16) NOT NULL DEFAULT 'user'");
  const result = await pool.query(
    `INSERT INTO users (username, password, salt, totp_secret, role)
     VALUES ($1, $2, $3, $4, 'user')
     ON CONFLICT (username) DO UPDATE SET totp_secret = EXCLUDED.totp_secret`,
    [username, password, salt, totpSecret]
  );

  if (result.rowCount === 0) {
    console.log(`User ${username} already exists`);
  } else {
    console.log(`Seeded user ${username}`);
  }
}

seedUser()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
