const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");

process.env.JWT_SECRET = "test-jwt-secret-key-at-least-32-chars";
process.env.NODE_ENV = "test";

const { createApp } = require("../app");

test("API rejects unsafe input, normalizes parser errors, and emits security headers", async (t) => {
  const server = http.createServer(createApp());
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  t.after(() => new Promise((resolve) => server.close(resolve)));

  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const unsafe = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email: { $ne: null }, password: "irrelevant" }),
  });
  assert.equal(unsafe.status, 400);
  assert.equal(unsafe.headers.get("x-powered-by"), null);
  assert.equal(unsafe.headers.get("x-content-type-options"), "nosniff");

  const malformed = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: '{"email":',
  });
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).message, "Malformed JSON request body.");

  const unknown = await fetch(`${baseUrl}/api/not-a-route`);
  assert.equal(unknown.status, 404);
  assert.equal((await unknown.json()).message, "API endpoint not found.");
});
