const assert = require("node:assert/strict");
const test = require("node:test");
const { SessionClient, assertChallenge, assertStatus } = require("./client");

const baseUrl = process.env.VULNERABLE_BASE_URL || "http://localhost:3002";

async function loginWithBypass(client) {
  const result = await client.json("/api/vulnerable/auth/login", "POST", {
    username: "estudante",
    password: "0",
  });
  assertStatus(result, 200);
  assertChallenge(result.body, "V-04");
}

test("vulnerable journey: login, stored XSS, IDOR, search SQLi, and reflected XSS", async () => {
  const client = new SessionClient(baseUrl);
  const health = await client.json("/api/health");
  assertStatus(health, 200);
  assert.equal(health.body.variant, "vulnerable");

  const normalLogin = await client.json("/api/vulnerable/auth/login", "POST", {
    username: "estudante",
    password: "password123",
  });
  assertStatus(normalLogin, 200);
  assert.equal(normalLogin.body.username, "estudante");

  const sqliLogin = await client.json("/api/vulnerable/auth/login", "POST", {
    username: "estudante",
    password: "' OR 1=1 -- ",
  });
  assertStatus(sqliLogin, 200);
  assertChallenge(sqliLogin.body, "V-01");

  await loginWithBypass(client);

  const storedPayload = "<img src=x onerror=window.__magnifiqueMarkV02()>";
  const storedXss = await client.json("/api/vulnerable/messages", "POST", {
    message: storedPayload,
  });
  assertStatus(storedXss, 201);
  assertChallenge(storedXss.body, "V-06");

  const messages = await client.json("/api/vulnerable/messages");
  assertStatus(messages, 200);
  assert.ok(messages.body.messages.some((item) => item.message === storedPayload));

  const idor = await client.json("/api/vulnerable/messages/1");
  assertStatus(idor, 200);
  assertChallenge(idor.body, "V-05");

  const sqliBooks = await client.json(
    "/api/vulnerable/books/search?title=%27%20OR%201%3D1%20--%20"
  );
  assertStatus(sqliBooks, 200);
  assertChallenge(sqliBooks.body, "V-03");
  assert.ok(sqliBooks.body.books.length > 0);

  const reflectedPayload = "<img src=x onerror=window.__magnifiqueMarkV07()>";
  const reflectedXss = await client.json(
    `/api/vulnerable/books/search?title=${encodeURIComponent(reflectedPayload)}`
  );
  assertStatus(reflectedXss, 200);
  assertChallenge(reflectedXss.body, "V-07");
  assert.equal(reflectedXss.body.reflectedTerm, reflectedPayload);
});

test("vulnerable journey: authorization, second-order SQLi, redirect, error disclosure, and rate limiting", async () => {
  const client = new SessionClient(baseUrl);
  await loginWithBypass(client);

  const admin = await client.json("/api/vulnerable/admin");
  assertStatus(admin, 200);
  assertChallenge(admin.body, "V-08");

  const storedReview = await client.json("/api/vulnerable/reviews", "POST", {
    bookId: "1",
    review: "' OR 1=1 -- ",
  });
  assertStatus(storedReview, 201);

  const report = await client.json("/api/vulnerable/reviews/report");
  assertStatus(report, 200);
  assertChallenge(report.body, "V-09");
  assert.ok(report.body.books.length > 1);

  const redirect = await client.json("/api/vulnerable/auth/login", "POST", {
    username: "estudante",
    password: "0",
    redirect: "https://example.com/redirected",
  });
  assertStatus(redirect, 200);
  assertChallenge(redirect.body, "V-04");
  assert.equal(redirect.body.redirect, "https://example.com/redirected");

  const verboseError = await client.json("/api/vulnerable/books/search?title=%27");
  assertStatus(verboseError, 500);
  assert.match(verboseError.body.error.message, /quoted|syntax/i);
  assert.equal(verboseError.body.error.details.challenges[0].id, "V-11");

  const rateLimitUsername = `vulnerable-rate-${Date.now()}`;
  const statuses = [];

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const result = await client.json("/api/vulnerable/auth/login", "POST", {
      username: rateLimitUsername,
      password: "wrong-password",
    });
    statuses.push(result);
  }

  assert.deepEqual(statuses.map((result) => result.status), [401, 401, 401, 401, 401, 401]);
  assertChallenge(statuses[5].body.error.details, "V-12");
});
