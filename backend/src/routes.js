import bcrypt from 'bcryptjs';
import { Router } from 'express';
import { config } from './config.js';
import {
  HttpError, authenticate, optionalAuth, requireRole, signToken, validId, validate, wrap,
} from './middleware.js';
import { Application, Job, User } from './models.js';
import {
  applySchema, jobSchema, jobUpdateSchema, loginSchema, registerSchema, searchSchema, statusSchema,
} from './schemas.js';

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A real hash to compare against when the email is unknown, so login takes about the same time
// whether or not the account exists.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', config.bcryptRounds);

export function buildRouter({ authLimiter } = {}) {
  const r = Router();
  const limit = authLimiter ? [authLimiter] : [];

  // ---------- auth ----------
  r.post('/auth/register', ...limit, validate(registerSchema), wrap(async (req, res) => {
    const { name, email, password, role, company } = req.body;
    if (await User.exists({ email })) throw new HttpError(409, 'An account with this email already exists.');
    const user = await User.create({
      name, email, role, company: role === 'employer' ? company : undefined,
      passwordHash: await bcrypt.hash(password, config.bcryptRounds),
    });
    res.status(201).json({ token: signToken(user), user });
  }));

  r.post('/auth/login', ...limit, validate(loginSchema), wrap(async (req, res) => {
    const user = await User.findOne({ email: req.body.email });
    const ok = await bcrypt.compare(req.body.password, user?.passwordHash ?? DUMMY_HASH);
    if (!user || !ok) throw new HttpError(401, 'Invalid email or password.');
    res.json({ token: signToken(user), user });
  }));

  r.get('/auth/me', authenticate, (req, res) => res.json({ user: req.user }));

  // ---------- jobs: public search ----------
  r.get('/jobs', validate(searchSchema, 'query'), wrap(async (req, res) => {
    const { q, location, type, skills, remote, salaryMin, sort, page, limit: perPage } = req.validatedQuery;
    const filter = { active: true };
    if (q) {
      const rx = new RegExp(escapeRegex(q), 'i');
      filter.$or = [{ title: rx }, { company: rx }, { skills: rx }];
    }
    if (location) filter.location = new RegExp(escapeRegex(location), 'i');
    if (type.length) filter.type = { $in: type };
    if (skills.length) filter.skills = { $in: skills };
    if (remote !== undefined) filter.remote = remote;
    if (salaryMin) filter.salaryMax = { $gte: salaryMin }; // the job can pay at least this much

    const order = sort === 'salary' ? { salaryMax: -1, createdAt: -1 } : { createdAt: -1 };
    const [items, total] = await Promise.all([
      Job.find(filter).sort(order).skip((page - 1) * perPage).limit(perPage).lean(),
      Job.countDocuments(filter),
    ]);
    res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / perPage)) });
  }));

  // ---------- jobs: employer management (declared before /jobs/:id) ----------
  r.get('/employer/jobs', authenticate, requireRole('employer'), wrap(async (req, res) => {
    const jobs = await Job.find({ postedBy: req.user._id }).sort({ createdAt: -1 }).lean();
    const counts = await Application.aggregate([
      { $match: { job: { $in: jobs.map((j) => j._id) } } },
      { $group: { _id: '$job', n: { $sum: 1 } } },
    ]);
    const byJob = new Map(counts.map((c) => [String(c._id), c.n]));
    res.json({ items: jobs.map((j) => ({ ...j, applicationCount: byJob.get(String(j._id)) ?? 0 })) });
  }));

  r.post('/jobs', authenticate, requireRole('employer'), validate(jobSchema), wrap(async (req, res) => {
    const job = await Job.create({ ...req.body, postedBy: req.user._id });
    res.status(201).json({ job });
  }));

  r.get('/jobs/:id', validId(), optionalAuth, wrap(async (req, res) => {
    const job = await Job.findById(req.params.id).populate('postedBy', 'name company').lean();
    if (!job || (!job.active && String(job.postedBy._id) !== String(req.user?._id))) throw new HttpError(404, 'Job not found.');
    const extra = {};
    if (req.user?.role === 'seeker') {
      extra.saved = req.user.savedJobs.some((id) => String(id) === String(job._id));
      extra.applied = Boolean(await Application.exists({ job: job._id, applicant: req.user._id }));
    }
    res.json({ job: { ...job, ...extra } });
  }));

  const ownJob = wrap(async (req, _res, next) => {
    const job = await Job.findById(req.params.id);
    if (!job) throw new HttpError(404, 'Job not found.');
    if (String(job.postedBy) !== String(req.user._id)) throw new HttpError(403, 'You can only change your own listings.');
    req.job = job;
    next();
  });

  r.put('/jobs/:id', validId(), authenticate, requireRole('employer'), ownJob, validate(jobUpdateSchema), wrap(async (req, res) => {
    req.job.set(req.body);
    await req.job.save();
    res.json({ job: req.job });
  }));

  r.delete('/jobs/:id', validId(), authenticate, requireRole('employer'), ownJob, wrap(async (req, res) => {
    await Promise.all([Application.deleteMany({ job: req.job._id }), req.job.deleteOne()]);
    await User.updateMany({ savedJobs: req.job._id }, { $pull: { savedJobs: req.job._id } });
    res.status(204).end();
  }));

  r.get('/jobs/:id/applications', validId(), authenticate, requireRole('employer'), ownJob, wrap(async (req, res) => {
    const items = await Application.find({ job: req.job._id }).sort({ createdAt: -1 })
      .populate('applicant', 'name email').lean();
    res.json({ items });
  }));

  // ---------- applications ----------
  r.post('/jobs/:id/apply', validId(), authenticate, requireRole('seeker'), validate(applySchema), wrap(async (req, res) => {
    const job = await Job.findById(req.params.id);
    if (!job || !job.active) throw new HttpError(404, 'Job not found or no longer accepting applications.');
    if (await Application.exists({ job: job._id, applicant: req.user._id })) {
      throw new HttpError(409, 'You have already applied to this job.');
    }
    const application = await Application.create({ job: job._id, applicant: req.user._id, coverLetter: req.body.coverLetter });
    res.status(201).json({ application });
  }));

  r.get('/applications/mine', authenticate, requireRole('seeker'), wrap(async (req, res) => {
    const items = await Application.find({ applicant: req.user._id }).sort({ createdAt: -1 })
      .populate('job', 'title company location type remote active').lean();
    res.json({ items });
  }));

  r.patch('/applications/:id/status', validId(), authenticate, requireRole('employer'), validate(statusSchema), wrap(async (req, res) => {
    const application = await Application.findById(req.params.id).populate('job', 'postedBy');
    if (!application || String(application.job?.postedBy) !== String(req.user._id)) throw new HttpError(404, 'Application not found.');
    application.status = req.body.status;
    await application.save();
    res.json({ application: { _id: application._id, status: application.status } });
  }));

  // ---------- saved jobs ----------
  r.get('/saved', authenticate, requireRole('seeker'), wrap(async (req, res) => {
    const user = await User.findById(req.user._id).populate({ path: 'savedJobs', match: { active: true } }).lean();
    res.json({ items: user.savedJobs });
  }));

  r.post('/jobs/:id/save', validId(), authenticate, requireRole('seeker'), wrap(async (req, res) => {
    if (!(await Job.exists({ _id: req.params.id, active: true }))) throw new HttpError(404, 'Job not found.');
    await User.updateOne({ _id: req.user._id }, { $addToSet: { savedJobs: req.params.id } });
    res.status(204).end();
  }));

  r.delete('/jobs/:id/save', validId(), authenticate, requireRole('seeker'), wrap(async (req, res) => {
    await User.updateOne({ _id: req.user._id }, { $pull: { savedJobs: req.params.id } });
    res.status(204).end();
  }));

  return r;
}
