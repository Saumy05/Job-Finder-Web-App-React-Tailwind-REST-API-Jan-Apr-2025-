import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import request from 'supertest';
import { Application, Job, User } from '../src/models.js';
import { clearDb, register, sampleJob, startTestApp, stopTestApp } from './helpers.js';

let app;
before(async () => { app = await startTestApp(); });
after(stopTestApp);
beforeEach(clearDb);

const post = (path, auth, body) => request(app).post(path).set('Authorization', auth).send(body);

async function postJob(employer, overrides) {
  const res = await post('/api/jobs', employer.auth, sampleJob(overrides));
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.job;
}

describe('creating jobs', () => {
  it('lets an employer post a job; skills are normalised and de-duplicated', async () => {
    const emp = await register(request, app, { role: 'employer' });
    const job = await postJob(emp, { skills: ['Node.js', ' node.js ', 'MongoDB'] });
    assert.deepEqual(job.skills, ['node.js', 'mongodb']);
    assert.equal(job.postedBy, emp.user._id);
    assert.equal(job.active, true);
  });

  it('refuses seekers (403) and anonymous users (401)', async () => {
    const seeker = await register(request, app);
    assert.equal((await post('/api/jobs', seeker.auth, sampleJob())).status, 403);
    assert.equal((await request(app).post('/api/jobs').send(sampleJob())).status, 401);
  });

  it('validates the payload with field-level messages', async () => {
    const emp = await register(request, app, { role: 'employer' });
    const res = await post('/api/jobs', emp.auth, sampleJob({ description: 'too short', type: 'weekend' }));
    assert.equal(res.status, 400);
    assert.ok(res.body.fields.description && res.body.fields.type);
    // The cross-field salary rule is checked once the individual fields are valid.
    const salary = await post('/api/jobs', emp.auth, sampleJob({ salaryMin: 100, salaryMax: 50 }));
    assert.equal(salary.status, 400);
    assert.ok(salary.body.fields.salaryMax);
  });

  it('ignores attempts to set the owner or id from the request body', async () => {
    const emp = await register(request, app, { role: 'employer' });
    const other = await register(request, app, { role: 'employer' });
    const res = await post('/api/jobs', emp.auth, sampleJob({ postedBy: other.user._id, _id: '000000000000000000000000' }));
    assert.equal(res.body.job.postedBy, emp.user._id);
    assert.notEqual(res.body.job._id, '000000000000000000000000');
  });
});

describe('searching jobs', () => {
  let emp;
  beforeEach(async () => {
    emp = await register(request, app, { role: 'employer' });
    await postJob(emp, { title: 'Senior Backend Engineer', company: 'Acme Labs', location: 'Berlin, Germany', type: 'full-time', remote: false, salaryMin: 80000, salaryMax: 110000, skills: ['node.js', 'mongodb'] });
    await postJob(emp, { title: 'React Frontend Developer', company: 'Globex', location: 'Remote', type: 'contract', remote: true, salaryMin: 50000, salaryMax: 70000, skills: ['react', 'tailwind'] });
    await postJob(emp, { title: 'Data Science Intern', company: 'Initech', location: 'Pune, India', type: 'internship', remote: false, salaryMin: 5000, salaryMax: 8000, skills: ['python', 'pandas'] });
    await postJob(emp, { title: 'C++ Systems Programmer', company: 'Umbrella', location: 'Austin, USA', type: 'full-time', remote: false, salaryMin: undefined, salaryMax: undefined, skills: ['c++', 'linux'] }); // no salary listed
  });

  const search = async (qs) => (await request(app).get(`/api/jobs${qs}`)).body;
  const titles = (body) => body.items.map((j) => j.title).sort();

  it('lists everything, newest first, when no filters are given', async () => {
    const body = await search('');
    assert.equal(body.total, 4);
    assert.equal(body.items[0].title, 'C++ Systems Programmer'); // posted last
  });

  it('matches text in title, company and skills, case-insensitively', async () => {
    assert.deepEqual(titles(await search('?q=frontend')), ['React Frontend Developer']);
    assert.deepEqual(titles(await search('?q=INITECH')), ['Data Science Intern']);
    assert.deepEqual(titles(await search('?q=pandas')), ['Data Science Intern']);
  });

  it('treats regex characters in the query as plain text', async () => {
    assert.deepEqual(titles(await search('?q=c%2B%2B')), ['C++ Systems Programmer']);
    for (const q of ['(', '.*', '[a-', '\\', '$']) {
      const res = await request(app).get('/api/jobs').query({ q });
      assert.equal(res.status, 200, `q=${q} should not crash`);
    }
  });

  it('filters by location, type (multi-value), remote and skills', async () => {
    assert.deepEqual(titles(await search('?location=berlin')), ['Senior Backend Engineer']);
    assert.equal((await search('?type=full-time,internship')).total, 3);
    assert.deepEqual(titles(await search('?remote=true')), ['React Frontend Developer']);
    assert.equal((await search('?remote=false')).total, 3);
    assert.deepEqual(titles(await search('?skills=react,python')), ['Data Science Intern', 'React Frontend Developer']);
  });

  it('filters by minimum salary using the top of each range (jobs without a salary are excluded)', async () => {
    assert.deepEqual(titles(await search('?salaryMin=100000')), ['Senior Backend Engineer']);
    assert.equal((await search('?salaryMin=60000')).total, 2);
  });

  it('sorts by salary, highest first, with unlisted salaries last', async () => {
    const body = await search('?sort=salary');
    assert.deepEqual(body.items.map((j) => j.title), ['Senior Backend Engineer', 'React Frontend Developer', 'Data Science Intern', 'C++ Systems Programmer']);
  });

  it('paginates', async () => {
    const p1 = await search('?limit=3&page=1');
    const p2 = await search('?limit=3&page=2');
    assert.equal(p1.items.length, 3);
    assert.equal(p2.items.length, 1);
    assert.deepEqual([p1.total, p1.pages, p2.page], [4, 2, 2]);
    assert.equal(new Set([...p1.items, ...p2.items].map((j) => j._id)).size, 4);
  });

  it('rejects invalid parameters instead of guessing', async () => {
    for (const qs of ['?limit=1000', '?page=0', '?type=bogus', '?sort=random', '?remote=maybe', '?salaryMin=-5', '?q=' + 'x'.repeat(101)]) {
      assert.equal((await request(app).get(`/api/jobs${qs}`)).status, 400, qs);
    }
  });

  it('cannot be tricked with MongoDB operators in the query string', async () => {
    // Express does not parse nested query objects, so the operator is ignored rather than executed.
    const res = await request(app).get('/api/jobs?q[$ne]=x&location[$regex]=.*&type[$ne]=full-time');
    assert.equal(res.status, 200);
    assert.equal(res.body.total, 4); // behaves exactly like an unfiltered search
  });

  it('hides closed listings from search', async () => {
    const mine = await request(app).get('/api/employer/jobs').set('Authorization', emp.auth);
    await request(app).put(`/api/jobs/${mine.body.items[0]._id}`).set('Authorization', emp.auth).send({ active: false });
    assert.equal((await search('')).total, 3);
  });
});

describe('viewing, editing and deleting a job', () => {
  it('returns a job with its poster, and 404 for unknown or malformed ids', async () => {
    const emp = await register(request, app, { role: 'employer' });
    const job = await postJob(emp);
    const res = await request(app).get(`/api/jobs/${job._id}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.job.postedBy.name, emp.user.name);
    assert.equal(res.body.job.postedBy.email, undefined);
    assert.equal((await request(app).get('/api/jobs/000000000000000000000000')).status, 404);
    assert.equal((await request(app).get('/api/jobs/not-an-id')).status, 404);
  });

  it('only the owner can edit or delete', async () => {
    const owner = await register(request, app, { role: 'employer' });
    const rival = await register(request, app, { role: 'employer' });
    const job = await postJob(owner);
    const edit = (auth) => request(app).put(`/api/jobs/${job._id}`).set('Authorization', auth).send({ title: 'Hijacked title' });
    assert.equal((await edit(rival.auth)).status, 403);
    assert.equal((await request(app).delete(`/api/jobs/${job._id}`).set('Authorization', rival.auth)).status, 403);
    assert.equal((await edit(owner.auth)).status, 200);
    assert.equal((await Job.findById(job._id)).title, 'Hijacked title');
  });

  it('a partial update changes only the given fields (does not reset remote, skills, currency)', async () => {
    const emp = await register(request, app, { role: 'employer' });
    const job = await postJob(emp, { remote: true, skills: ['react'], currency: 'EUR' });
    const res = await request(app).put(`/api/jobs/${job._id}`).set('Authorization', emp.auth).send({ title: 'Renamed role' });
    assert.equal(res.status, 200);
    assert.equal(res.body.job.title, 'Renamed role');
    assert.equal(res.body.job.remote, true);
    assert.deepEqual(res.body.job.skills, ['react']);
    assert.equal(res.body.job.currency, 'EUR');
  });

  it('keeps salary ordering valid on update', async () => {
    const emp = await register(request, app, { role: 'employer' });
    const job = await postJob(emp);
    const res = await request(app).put(`/api/jobs/${job._id}`).set('Authorization', emp.auth).send({ salaryMin: 200, salaryMax: 100 });
    assert.equal(res.status, 400);
  });

  it('closed listings are 404 to the public but visible to their owner', async () => {
    const emp = await register(request, app, { role: 'employer' });
    const job = await postJob(emp);
    await request(app).put(`/api/jobs/${job._id}`).set('Authorization', emp.auth).send({ active: false });
    assert.equal((await request(app).get(`/api/jobs/${job._id}`)).status, 404);
    assert.equal((await request(app).get(`/api/jobs/${job._id}`).set('Authorization', emp.auth)).status, 200);
  });

  it('deleting a job also removes its applications and saved references', async () => {
    const emp = await register(request, app, { role: 'employer' });
    const seeker = await register(request, app);
    const job = await postJob(emp);
    await post(`/api/jobs/${job._id}/apply`, seeker.auth, { coverLetter: 'hi' });
    await post(`/api/jobs/${job._id}/save`, seeker.auth, {});
    assert.equal((await request(app).delete(`/api/jobs/${job._id}`).set('Authorization', emp.auth)).status, 204);
    assert.equal(await Application.countDocuments(), 0);
    assert.deepEqual((await User.findById(seeker.user._id)).savedJobs, []);
  });
});

describe('applications', () => {
  let emp; let seeker; let job;
  beforeEach(async () => {
    emp = await register(request, app, { role: 'employer' });
    seeker = await register(request, app);
    job = await postJob(emp);
  });

  it('a seeker can apply once; applying again is a 409', async () => {
    const first = await post(`/api/jobs/${job._id}/apply`, seeker.auth, { coverLetter: 'I would love this role.' });
    assert.equal(first.status, 201);
    assert.equal(first.body.application.status, 'applied');
    assert.equal((await post(`/api/jobs/${job._id}/apply`, seeker.auth, {})).status, 409);
  });

  it('employers and anonymous users cannot apply', async () => {
    assert.equal((await post(`/api/jobs/${job._id}/apply`, emp.auth, {})).status, 403);
    assert.equal((await request(app).post(`/api/jobs/${job._id}/apply`).send({})).status, 401);
  });

  it('cannot apply to a closed or missing job, or with an oversized cover letter', async () => {
    assert.equal((await post(`/api/jobs/${job._id}/apply`, seeker.auth, { coverLetter: 'x'.repeat(3001) })).status, 400);
    await request(app).put(`/api/jobs/${job._id}`).set('Authorization', emp.auth).send({ active: false });
    assert.equal((await post(`/api/jobs/${job._id}/apply`, seeker.auth, {})).status, 404);
    assert.equal((await post('/api/jobs/000000000000000000000000/apply', seeker.auth, {})).status, 404);
  });

  it('the seeker sees their own applications with job details', async () => {
    await post(`/api/jobs/${job._id}/apply`, seeker.auth, {});
    const res = await request(app).get('/api/applications/mine').set('Authorization', seeker.auth);
    assert.equal(res.body.items.length, 1);
    assert.equal(res.body.items[0].job.title, job.title);
    const other = await register(request, app);
    assert.equal((await request(app).get('/api/applications/mine').set('Authorization', other.auth)).body.items.length, 0);
  });

  it('the job owner sees applicants (name and email only); other employers do not', async () => {
    await post(`/api/jobs/${job._id}/apply`, seeker.auth, { coverLetter: 'hello' });
    const res = await request(app).get(`/api/jobs/${job._id}/applications`).set('Authorization', emp.auth);
    assert.equal(res.status, 200);
    assert.equal(res.body.items[0].applicant.email, seeker.email);
    assert.equal(res.body.items[0].applicant.passwordHash, undefined);
    const rival = await register(request, app, { role: 'employer' });
    assert.equal((await request(app).get(`/api/jobs/${job._id}/applications`).set('Authorization', rival.auth)).status, 403);
    assert.equal((await request(app).get(`/api/jobs/${job._id}/applications`).set('Authorization', seeker.auth)).status, 403);
  });

  it('the owner can move an application through the pipeline; others cannot', async () => {
    const applied = await post(`/api/jobs/${job._id}/apply`, seeker.auth, {});
    const id = applied.body.application._id;
    const patch = (auth, status) => request(app).patch(`/api/applications/${id}/status`).set('Authorization', auth).send({ status });
    assert.equal((await patch(emp.auth, 'interview')).body.application.status, 'interview');
    assert.equal((await patch(emp.auth, 'hired-immediately')).status, 400);
    const rival = await register(request, app, { role: 'employer' });
    assert.equal((await patch(rival.auth, 'rejected')).status, 404);
    assert.equal((await patch(seeker.auth, 'offer')).status, 403);
    assert.equal((await Application.findById(id)).status, 'interview');
  });

  it('job detail tells a signed-in seeker whether they saved or applied', async () => {
    let res = await request(app).get(`/api/jobs/${job._id}`).set('Authorization', seeker.auth);
    assert.deepEqual([res.body.job.saved, res.body.job.applied], [false, false]);
    await post(`/api/jobs/${job._id}/save`, seeker.auth, {});
    await post(`/api/jobs/${job._id}/apply`, seeker.auth, {});
    res = await request(app).get(`/api/jobs/${job._id}`).set('Authorization', seeker.auth);
    assert.deepEqual([res.body.job.saved, res.body.job.applied], [true, true]);
    res = await request(app).get(`/api/jobs/${job._id}`);
    assert.equal(res.body.job.saved, undefined);
  });

  it('the employer dashboard lists their jobs with application counts', async () => {
    const second = await register(request, app);
    await post(`/api/jobs/${job._id}/apply`, seeker.auth, {});
    await post(`/api/jobs/${job._id}/apply`, second.auth, {});
    const other = await postJob(emp, { title: 'Quiet Role Nobody Wants' });
    const res = await request(app).get('/api/employer/jobs').set('Authorization', emp.auth);
    const byId = Object.fromEntries(res.body.items.map((j) => [j._id, j.applicationCount]));
    assert.equal(byId[job._id], 2);
    assert.equal(byId[other._id], 0);
    assert.equal((await request(app).get('/api/employer/jobs').set('Authorization', seeker.auth)).status, 403);
  });
});

describe('saved jobs', () => {
  it('saving is idempotent, listable and reversible', async () => {
    const emp = await register(request, app, { role: 'employer' });
    const seeker = await register(request, app);
    const job = await postJob(emp);
    await post(`/api/jobs/${job._id}/save`, seeker.auth, {});
    await post(`/api/jobs/${job._id}/save`, seeker.auth, {});
    let res = await request(app).get('/api/saved').set('Authorization', seeker.auth);
    assert.equal(res.body.items.length, 1);
    assert.equal((await request(app).delete(`/api/jobs/${job._id}/save`).set('Authorization', seeker.auth)).status, 204);
    res = await request(app).get('/api/saved').set('Authorization', seeker.auth);
    assert.equal(res.body.items.length, 0);
  });

  it('is for seekers only, needs a real job, and hides jobs that were closed', async () => {
    const emp = await register(request, app, { role: 'employer' });
    const seeker = await register(request, app);
    const job = await postJob(emp);
    assert.equal((await post(`/api/jobs/${job._id}/save`, emp.auth, {})).status, 403);
    assert.equal((await post('/api/jobs/000000000000000000000000/save', seeker.auth, {})).status, 404);
    await post(`/api/jobs/${job._id}/save`, seeker.auth, {});
    await request(app).put(`/api/jobs/${job._id}`).set('Authorization', emp.auth).send({ active: false });
    assert.equal((await request(app).get('/api/saved').set('Authorization', seeker.auth)).body.items.length, 0);
  });
});
