import { test } from 'node:test';
import assert from 'node:assert/strict';
import session from 'express-session';
import { createApp } from '../app.js';

test('static frontend can use credentialed API requests; other origins are rejected', async () => {
  let ready = true;
  const origin = 'https://www.example.com';
  const server = createApp({
    store: new session.MemoryStore(),
    sessionSecret: 'cross-origin-test-secret-with-at-least-32-characters',
    isProduction: true,
    trustProxy: 1,
    frontendOrigins: [origin],
    healthCheck: () => ready,
  }).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const preflight = await fetch(base + '/api/admin/logout', {
      method: 'OPTIONS',
      headers: { Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'content-type,x-csrf-token' },
    });
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get('access-control-allow-origin'), origin);
    assert.equal(preflight.headers.get('access-control-allow-credentials'), 'true');
    assert.match(preflight.headers.get('access-control-allow-headers'), /X-CSRF-Token/);
    assert.equal(preflight.headers.get('set-cookie'), null);

    const token = await fetch(base + '/api/csrf-token', { headers: { Origin: origin, 'X-Forwarded-Proto': 'https' } });
    const cookie = token.headers.get('set-cookie');
    assert.match(cookie, /HttpOnly/);
    assert.match(cookie, /Secure/);
    assert.match(cookie, /SameSite=None/);
    const { csrfToken } = await token.json();
    const response = await fetch(base + '/api/admin/logout', {
      method: 'POST',
      headers: { Origin: origin, Cookie: cookie.split(';')[0], 'X-CSRF-Token': csrfToken, Accept: 'application/json' },
    });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('access-control-allow-origin'), origin);
    assert.match(response.headers.get('set-cookie'), /SameSite=None/);
    assert.match(response.headers.get('set-cookie'), /Secure/);
    assert.equal((await fetch(base + '/api/admin/logout', { method: 'POST', headers: { Origin: origin } })).status, 403);

    for (const untrusted of ['https://evil.example', 'https://www.example.com.evil.example', 'null']) {
      const denied = await fetch(base + '/api/csrf-token', { headers: { Origin: untrusted } });
      assert.equal(denied.status, 403);
      assert.equal(denied.headers.get('access-control-allow-origin'), null);
      assert.equal(denied.headers.get('set-cookie'), null);
    }
    assert.equal((await fetch(base + '/events')).status, 404);
    assert.equal((await fetch(base + '/health')).status, 200);
    ready = false;
    assert.equal((await fetch(base + '/health')).status, 503);
  } finally {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
});

test('CORS configuration rejects wildcards and URL paths', () => {
  for (const origin of ['*', 'https://example.com/', 'https://example.com/path']) {
    assert.throws(() => createApp({ sessionSecret: 'test-secret', frontendOrigins: [origin] }));
  }
});
