const { createApp } = require("./app");
const { getConfig } = require("./config");
const { ensureExerciseTables, pool } = require("./db");

const config = getConfig();
const app = createApp({
  db: pool,
  appVariant: config.appVariant,
  frontendOrigin: config.frontendOrigin,
  sessionSecret: config.sessionSecret,
  nodeEnv: config.nodeEnv,
});
let server;

ensureExerciseTables()
  .then(() => {
    server = app.listen(config.port, () => {
      console.log(`Backend listening on port ${config.port}`);
    });
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });

let shuttingDown = false;

const shutdown = (signal) => {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  console.log(`${signal} received; shutting down`);
  const closeServer = server
    ? (callback) => server.close(callback)
    : (callback) => callback();
  closeServer(async () => {
    await pool.end();
    process.exit(0);
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
