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
const { generateTotp, verifyTotp } = require("../../src/totp");
const { validateBody } = require("../../src/validation");

test("secure book filters use parameter placeholders", () => {
  const result = buildBookFilters({ title: "Tolkien", category: "Fantasy" });

  assert.equal(result.clause, "WHERE title ILIKE $1 AND category ILIKE $2");
  assert.deepEqual(result.values, ["%Tolkien%", "%Fantasy%"]);
});

test("secure book filters ignore blank values and reject long values", () => {
  assert.deepEqual(buildBookFilters({ title: "  " }), {
    clause: "",
    values: [],
    orderBy: "book_id DESC",
  });
  assert.throws(
    () => buildBookFilters({ title: "x".repeat(129) }),
    /at most 128 characters/
  );
});

test("secure book filters support advanced search controls safely", () => {
  const result = buildBookFilters({
    searchFor: "Middle earth",
    within: "keywords",
    match: "all",
    priceMin: "10",
    priceMax: "25.50",
    dateFrom: "1930-01-01",
    dateTo: "1970-01-01",
    sort: "price",
  });

  assert.match(result.clause, /keywords ILIKE \$1/);
  assert.match(result.clause, /keywords ILIKE \$2/);
  assert.match(result.clause, /price >= \$3/);
  assert.match(result.clause, /price <= \$4/);
  assert.match(result.clause, /book_date >= \$5/);
  assert.match(result.clause, /book_date <= \$6/);
  assert.deepEqual(result.values, ["%Middle%", "%earth%", 10, 25.5, "1930-01-01", "1970-01-01"]);
  assert.equal(result.orderBy, "price ASC");
});

test("secure advanced book filters reject invalid values", () => {
  assert.throws(() => buildBookFilters({ priceMin: "0 OR 1=1" }), /non-negative number/);
  assert.throws(() => buildBookFilters({ dateFrom: "01-01-1930" }), /valid date/);
  assert.throws(() => buildBookFilters({ within: "notes", searchFor: "text" }), /Invalid advanced/);
  assert.throws(() => buildBookFilters({ sort: "book_id" }), /Invalid sort/);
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
  assert.throws(
    () => getConfig({ ...process.env, APP_VARIANT: "other" }),
    /secure, vulnerable, or combined/
  );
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

test("TOTP generates and verifies the seeded demonstration code", () => {
  const secret = "JBSWY3DPEHPK3PXP";
  const timestamp = 1_700_000_000_000;
  const code = generateTotp(secret, timestamp);

  assert.match(code, /^\d{6}$/);
  assert.equal(verifyTotp(code, secret, timestamp), true);
  assert.equal(verifyTotp("000000", secret, timestamp), false);
});
