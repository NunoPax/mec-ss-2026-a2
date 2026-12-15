const assert = require("node:assert/strict");

class SessionClient {
  constructor(baseUrl) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.cookie = "";
  }

  async request(path, options = {}) {
    const headers = { ...(options.headers || {}) };

    if (this.cookie) {
      headers.cookie = this.cookie;
    }

    const response = await fetch(`${this.baseUrl}${path}`, {
      ...options,
      headers,
    });
    const setCookie = response.headers.get("set-cookie");

    if (setCookie) {
      this.cookie = setCookie.split(";")[0];
    }

    const text = await response.text();
    let body = null;

    if (text) {
      body = JSON.parse(text);
    }

    return { body, response, status: response.status };
  }

  async json(path, method = "GET", body, headers = {}) {
    const requestHeaders = { ...headers };
    const options = { method, headers: requestHeaders };

    if (body !== undefined) {
      requestHeaders["Content-Type"] = "application/json";
      options.body = JSON.stringify(body);
    }

    return this.request(path, options);
  }
}

function assertStatus(result, expectedStatus) {
  assert.equal(result.status, expectedStatus, JSON.stringify(result.body));
}

function assertChallenge(body, challengeId) {
  assert.ok(
    body.challenges?.some((challenge) => challenge.id === challengeId && challenge.solved),
    `Expected challenge ${challengeId}: ${JSON.stringify(body)}`
  );
}

module.exports = { SessionClient, assertChallenge, assertStatus };
