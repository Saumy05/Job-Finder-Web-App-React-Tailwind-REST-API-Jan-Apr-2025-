import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import request from 'supertest';
import { startTestApp, stopTestApp } from './helpers.js';

let app;
before(async () => { app = await startTestApp({ rateLimitAuth: true }); });
after(stopTestApp);

describe('HTTP hardening', () => {
  it('sends security headers and hides the framework', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.status, 200);
    assert.equal(res.headers['x-powered-by'], undefined);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.ok(res.headers['content-security-policy']);
  });

  it('allows only the configured CORS origin', async () => {
    const ok = await request(app).get('/api/health').set('Origin', 'http://localhost:5173');
    assert.equal(ok.headers['access-control-allow-origin'], 'http://localhost:5173');
    const bad = await request(app).get('/api/health').set('Origin', 'https://evil.example');
    assert.equal(bad.headers['access-control-allow-origin'], undefined);
  });

  it('rejects oversized and malformed JSON bodies cleanly', async () => {
    const big = await request(app).post('/api/auth/login').send({ email: 'a@b.co', password: 'x'.repeat(200_000) });
    assert.equal(big.status, 413);
    const bad = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"email":');
    assert.equal(bad.status, 400);
    assert.equal(bad.body.error, 'Invalid JSON.');
  });

  it('returns JSON 404s and never leaks a stack trace', async () => {
    const res = await request(app).get('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.deepEqual(Object.keys(res.body), ['error']);
  });
});

describe('rate limiting', () => {
  it('throttles repeated sign-in attempts', async () => {
    const attempt = () => request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'wrong-password' });
    let last;
    for (let i = 0; i < 25; i++) last = await attempt();
    assert.equal(last.status, 429);
    assert.match(last.body.error, /Too many attempts/);
  });

  it('does not throttle ordinary browsing', async () => {
    for (let i = 0; i < 30; i++) assert.equal((await request(app).get('/api/jobs')).status, 200);
  });
});
