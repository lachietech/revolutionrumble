import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { api, resetCsrf } from "../src/api.js";

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
  resetCsrf();
});

test("concurrent mutations share a CSRF request and include credentials", async () => {
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, ...options });
    return Response.json(
      url.endsWith("/csrf-token") ? { csrfToken: "secure" } : { ok: true },
    );
  };
  await Promise.all([
    api("/api/one", { method: "POST", body: { name: "Alex" } }),
    api("/api/two", { method: "DELETE" }),
  ]);
  assert.equal(
    calls.filter((call) => call.url.endsWith("/csrf-token")).length,
    1,
  );
  assert.ok(calls.every((call) => call.credentials === "include"));
  assert.ok(
    calls.every((call) =>
      call.url.startsWith(
        "https://personal-website-53mf.onrender.com/revolution-rumble/api/",
      ),
    ),
  );
  assert.ok(
    calls.slice(1).every((call) => call.headers["X-CSRF-Token"] === "secure"),
  );
  assert.equal(calls[1].body, JSON.stringify({ name: "Alex" }));
});

test("expired CSRF retries once, then exposes the HTTP status", async () => {
  let tokens = 0;
  let mutations = 0;
  globalThis.fetch = async (url) => {
    if (url.endsWith("/csrf-token"))
      return Response.json({ csrfToken: `token-${++tokens}` });
    mutations++;
    return Response.json({ error: "Invalid CSRF token" }, { status: 403 });
  };
  await assert.rejects(
    api("/api/save", { method: "POST" }),
    (error) => error.status === 403,
  );
  assert.equal(tokens, 2);
  assert.equal(mutations, 2);
});

test("read failures preserve HTTP errors and cancellation", async () => {
  globalThis.fetch = async () =>
    Response.json({ error: "Sign in required" }, { status: 401 });
  await assert.rejects(
    api("/api/profile"),
    (error) => error.status === 401 && error.message === "Sign in required",
  );
  const cancelled = new DOMException("Cancelled", "AbortError");
  globalThis.fetch = async () => {
    throw cancelled;
  };
  await assert.rejects(api("/api/profile"), (error) => error === cancelled);
});
