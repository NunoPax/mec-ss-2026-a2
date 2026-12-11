const { Pool } = require("pg");
const { getConfig } = require("./config");

const pool = new Pool(getConfig().db);

async function ensureExerciseTables() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS reviews (
      review_id SERIAL PRIMARY KEY,
      book_id INTEGER NOT NULL REFERENCES books(book_id),
      author VARCHAR(32) NOT NULL,
      review VARCHAR(256) NOT NULL
    )
  `);
}

module.exports = { ensureExerciseTables, pool };
