const assert = require("node:assert/strict");
const test = require("node:test");
const { SessionClient, assertStatus } = require("./client");
const { generateTotp } = require("../../src/totp");

const baseUrl = process.env.SECURE_BASE_URL || "http://localhost:3000";
const demoTotpSecret = "JBSWY3DPEHPK3PXP";

async function loginWithTwoFactor(client) {
  const login = await client.json("/api/auth/login", "POST", {
    username: "estudante",
    password: "password123",
  });
  assertStatus(login, 200);
  assert.equal(login.body.twoFactorRequired, true);

  const verification = await client.json("/api/auth/2fa/verify", "POST", {
    code: generateTotp(demoTotpSecret),
  });
  assertStatus(verification, 200);
  assert.equal(verification.body.username, "estudante");
}

test("secure journey: authentication, messages, books, reviews, and logout", async () => {
  const client = new SessionClient(baseUrl);
  const health = await client.json("/api/health");
  assertStatus(health, 200);
  assert.equal(health.body.variant, "secure");

  await loginWithTwoFactor(client);

  const session = await client.json("/api/auth/me");
  assertStatus(session, 200);
  assert.equal(session.body.username, "estudante");

  const csrf = await client.json("/api/auth/csrf-token");
  assertStatus(csrf, 200);
  assert.match(csrf.body.token, /^[a-f0-9]{64}$/);

  const messageText = `secure integration message ${Date.now()}`;
  const message = await client.json(
    "/api/messages",
    "POST",
    { message: messageText },
    { "X-CSRF-Token": csrf.body.token }
  );
  assertStatus(message, 201);
  assert.equal(message.body.message, messageText);

  const messages = await client.json("/api/messages");
  assertStatus(messages, 200);
  assert.ok(messages.body.messages.some((item) => item.message === messageText));

  const books = await client.json("/api/books/search?authors=Tolkien");
  assertStatus(books, 200);
  assert.ok(books.body.books.length > 0);

  const advancedBooks = await client.json(
    "/api/books/search?searchFor=Middle%20earth&within=keywords&match=all&priceMin=10&priceMax=25&sort=price"
  );
  assertStatus(advancedBooks, 200);
  assert.ok(advancedBooks.body.books.length > 0);
  assert.ok(advancedBooks.body.books.every((book) => Number(book.price) >= 10 && Number(book.price) <= 25));

  const options = await client.json("/api/books/options");
  assertStatus(options, 200);
  assert.ok(options.body.authors.includes("J. R. R. Tolkien"));

  const review = await client.json(
    "/api/reviews",
    "POST",
    { bookId: "1", review: `secure review ${Date.now()}` },
    { "X-CSRF-Token": csrf.body.token }
  );
  assertStatus(review, 201);

  const reviews = await client.json("/api/reviews");
  assertStatus(reviews, 200);
  assert.ok(reviews.body.reviews.some((item) => item.review_id === review.body.review_id));

  const logout = await client.json("/api/auth/logout", "POST");
  assertStatus(logout, 204);

  const afterLogout = await client.json("/api/auth/me");
  assertStatus(afterLogout, 401);
});

test("secure journey: CSRF, ownership, authorization, isolation, and rate limiting", async () => {
  const client = new SessionClient(baseUrl);
  await loginWithTwoFactor(client);

  const csrf = await client.json("/api/auth/csrf-token");
  assertStatus(csrf, 200);

  const missingCsrf = await client.json("/api/messages", "POST", {
    message: "this request has no token",
  });
  assertStatus(missingCsrf, 403);

  const otherMessage = await client.json("/api/messages/1");
  assertStatus(otherMessage, 404);

  const admin = await client.json("/api/admin");
  assertStatus(admin, 403);

  const isolatedVulnerableRoute = await client.json("/api/vulnerable/admin");
  assertStatus(isolatedVulnerableRoute, 404);

  const rateLimitedUsername = `secure-rate-${Date.now()}`;
  const statuses = [];

  for (let attempt = 0; attempt < 6; attempt += 1) {
    const result = await client.json("/api/auth/login", "POST", {
      username: rateLimitedUsername,
      password: "wrong-password",
    });
    statuses.push(result.status);
  }

  assert.deepEqual(statuses.slice(0, 5), [401, 401, 401, 401, 401]);
  assert.equal(statuses[5], 429);
});
