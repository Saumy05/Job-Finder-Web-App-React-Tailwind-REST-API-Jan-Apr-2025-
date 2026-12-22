import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';
import { clearDb, register, startTestApp, stopTestApp } from './helpers.js';

let app;
before(async () => { app = await startTestApp(); });
after(stopTestApp);
beforeEach(clearDb);

describe('registration', () => {
  it('creates a seeker and returns a token without exposing the password hash', async () => {
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'Ada Lovelace', email: 'ADA@Example.com', password: 'analytical-engine', role: 'seeker' });
    assert.equal(res.status, 201);
    assert.ok(res.body.token);
    assert.equal(res.body.user.email, 'ada@example.com'); // normalised
    assert.equal(res.body.user.role, 'seeker');
    assert.equal(res.body.user.passwordHash, undefined);
    assert.ok(!JSON.stringify(res.body).includes('analytical-engine'));
  });

  it('stores a bcrypt hash, never the password', async () => {
    await register(request, app, { email: 'h@example.com', password: 'a-long-password' });
    const raw = await mongoose.connection.collection('users').findOne({ email: 'h@example.com' });
    assert.match(raw.passwordHash, /^\$2[aby]\$/);
    assert.notEqual(raw.passwordHash, 'a-long-password');
  });

  it('requires a company name for employers', async () => {
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'Boss', email: 'b@example.com', password: 'password123', role: 'employer' });
    assert.equal(res.status, 400);
    assert.ok(res.body.fields.company);
  });

  it('rejects duplicate emails regardless of case', async () => {
    await register(request, app, { email: 'dup@example.com' });
    const res = await request(app).post('/api/auth/register')
      .send({ name: 'Other', email: 'DUP@example.com', password: 'password123', role: 'seeker' });
    assert.equal(res.status, 409);
  });

  for (const [label, patch, field] of [
    ['short password', { password: 'short' }, 'password'],
    ['password over bcrypt\'s 72-byte limit', { password: 'x'.repeat(73) }, 'password'],
    ['bad email', { email: 'not-an-email' }, 'email'],
    ['unknown role', { role: 'admin' }, 'role'],
    ['one-letter name', { name: 'A' }, 'name'],
  ]) {
    it(`rejects ${label} with a field-level message`, async () => {
      const res = await request(app).post('/api/auth/register')
        .send({ name: 'Valid Name', email: 'v@example.com', password: 'password123', role: 'seeker', ...patch });
      assert.equal(res.status, 400);
      assert.ok(res.body.fields[field], `expected an error on ${field}`);
    });
  }
});

describe('login', () => {
  it('signs in with the right password', async () => {
    const u = await register(request, app);
    const res = await request(app).post('/api/auth/login').send({ email: u.email.toUpperCase(), password: u.password });
    assert.equal(res.status, 200);
    assert.ok(res.body.token);
  });

  it('gives the same message for a wrong password and an unknown account', async () => {
    const u = await register(request, app);
    const wrong = await request(app).post('/api/auth/login').send({ email: u.email, password: 'wrong-password' });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'nobody@example.com', password: 'whatever123' });
    assert.equal(wrong.status, 401);
    assert.equal(unknown.status, 401);
    assert.equal(wrong.body.error, unknown.body.error);
  });

  it('rejects NoSQL-injection style payloads', async () => {
    await register(request, app);
    const res = await request(app).post('/api/auth/login').send({ email: { $gt: '' }, password: { $gt: '' } });
    assert.equal(res.status, 400);
  });
});

describe('/auth/me and tokens', () => {
  it('returns the current user for a valid token', async () => {
    const u = await register(request, app, { role: 'employer' });
    const res = await request(app).get('/api/auth/me').set('Authorization', u.auth);
    assert.equal(res.status, 200);
    assert.equal(res.body.user.role, 'employer');
  });

  it('rejects missing, malformed and tampered tokens', async () => {
    const u = await register(request, app);
    assert.equal((await request(app).get('/api/auth/me')).status, 401);
    assert.equal((await request(app).get('/api/auth/me').set('Authorization', 'Bearer garbage')).status, 401);
    assert.equal((await request(app).get('/api/auth/me').set('Authorization', `${u.auth}x`)).status, 401);
  });

  it('stops accepting the token once the account is deleted', async () => {
    const u = await register(request, app);
    await mongoose.connection.collection('users').deleteMany({});
    assert.equal((await request(app).get('/api/auth/me').set('Authorization', u.auth)).status, 401);
  });
});
