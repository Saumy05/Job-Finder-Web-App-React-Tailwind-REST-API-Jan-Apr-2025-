import { existsSync } from 'node:fs';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

// Use a locally installed mongod when there is one; otherwise mongodb-memory-server downloads one.
for (const candidate of ['/opt/homebrew/bin/mongod', '/usr/local/bin/mongod', '/usr/bin/mongod']) {
  if (!process.env.MONGOMS_SYSTEM_BINARY && existsSync(candidate)) process.env.MONGOMS_SYSTEM_BINARY = candidate;
}
process.env.JWT_SECRET = 'test-secret';
process.env.BCRYPT_ROUNDS = '4'; // fast hashing in tests

let mongod;

/** Start an in-memory MongoDB, connect, and return a fresh Express app. */
export async function startTestApp(options = { rateLimitAuth: false }) {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
  const { createApp } = await import('../src/app.js');
  const models = await import('../src/models.js');
  await Promise.all(Object.values(models).filter((m) => m?.syncIndexes).map((m) => m.syncIndexes()));
  return createApp(options);
}

export async function stopTestApp() {
  await mongoose.disconnect();
  await mongod?.stop();
}

export async function clearDb() {
  await Promise.all(Object.values(mongoose.connection.collections).map((c) => c.deleteMany({})));
}

let counter = 0;

/** Register a user through the API and return { token, user, auth } where auth is the header value. */
export async function register(request, app, { role = 'seeker', ...overrides } = {}) {
  counter += 1;
  const body = {
    name: `Test User ${counter}`,
    email: `user${counter}@example.com`,
    password: 'correct-horse-battery',
    role,
    ...(role === 'employer' ? { company: `Company ${counter}` } : {}),
    ...overrides,
  };
  const res = await request(app).post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`register failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { ...res.body, auth: `Bearer ${res.body.token}`, password: body.password, email: body.email };
}

export const sampleJob = (overrides = {}) => ({
  title: 'Senior Backend Engineer',
  company: 'Acme Labs',
  location: 'Berlin, Germany',
  type: 'full-time',
  remote: false,
  salaryMin: 80000,
  salaryMax: 110000,
  description: 'Build and run the APIs behind our product. You will own services end to end.',
  skills: ['node.js', 'mongodb'],
  ...overrides,
});
