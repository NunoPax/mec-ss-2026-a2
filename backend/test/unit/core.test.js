const assert = require("node:assert/strict");
const test = require("node:test");
const {
  buildBookFilters,
  buildVulnerableBookFilters,
  parseBookId,
  parseMessageId,
  parsePaginationValue,
} = require("../../src/app");
const { getConfig, parsePort } = require("../../src/config");
const { validateBody } = require("../../src/validation");

test("secure book filters use parameter placeholders", () => {
  const result = buildBookFilters({ title: "Tolkien", category: "Fantasy" });

  assert.equal(result.clause, "WHERE title ILIKE $1 AND category ILIKE $2");
  assert.deepEqual(result.values, ["%Tolkien%", "%Fantasy%"]);
});

test("secure book filters ignore blank values and reject long values", () => {
  assert.deepEqual(buildBookFilters({ title: "  " }), { clause: "", values: [] });
  assert.throws(
    () => buildBookFilters({ title: "x".repeat(129) }),
    /at most 128 characters/
  );
});

test("vulnerable book filters build dynamic SQL and identify injection input", () => {
  const result = buildVulnerableBookFilters({ title: "' OR 1=1 -- " });

  assert.equal(result.injectionAttempt, true);
  assert.equal(result.clause, "WHERE title ILIKE '%' OR 1=1 --%'");
});

test("pagination and identifiers accept positive values and reject invalid values", () => {
  assert.equal(parsePaginationValue(undefined, "limit", 20, 50), 20);
  assert.equal(parsePaginationValue("50", "limit", 20, 50), 50);
  assert.equal(parseMessageId("4"), 4);
  assert.equal(parseBookId("11"), 11);
  assert.throws(() => parsePaginationValue("51", "limit", 20, 50), /at most 50/);
  assert.throws(() => parseMessageId("0"), /positive integer/);
  assert.throws(() => parseBookId("nope"), /positive integer/);
});

test("configuration validates the selected application variant and ports", () => {
  const config = getConfig({
    APP_VARIANT: "vulnerable",
    PORT: "3002",
    FRONTEND_ORIGIN: "http://localhost:5174",
    SESSION_SECRET: "test-secret",
    DB_HOST: "db",
    DB_PORT: "5432",
    DB_USER: "user",
    DB_PASSWORD: "password",
    DB_NAME: "database",
  });

  assert.equal(config.appVariant, "vulnerable");
  assert.equal(config.port, 3002);
  assert.equal(config.frontendOrigin, "http://localhost:5174");
  assert.throws(() => getConfig({ ...process.env, APP_VARIANT: "other" }), /secure or vulnerable/);
  assert.throws(() => parsePort("70000"), /valid TCP port/);
});

test("body validation reports missing, wrong-type, blank, and long fields", () => {
  const middleware = validateBody({
    username: { required: true, type: "string", maxLength: 4 },
    message: { required: true, type: "string", trim: true },
  });
  let error;

  middleware(
    { body: { username: 12, message: "   " } },
    {},
    (nextError) => {
      error = nextError;
    }
  );

  assert.equal(error.statusCode, 400);
  assert.deepEqual(error.details.fields, {
    username: "must be a string",
    message: "must not be blank",
  });
});
