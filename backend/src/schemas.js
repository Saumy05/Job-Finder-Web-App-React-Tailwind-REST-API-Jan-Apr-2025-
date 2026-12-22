import { z } from 'zod';
import { APPLICATION_STATUSES, JOB_TYPES } from './models.js';

const email = z.string().trim().toLowerCase().email('Enter a valid email address.');

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(60),
  email,
  // bcrypt only uses the first 72 bytes, so longer passwords are rejected rather than silently truncated.
  password: z.string().min(8, 'Password must be at least 8 characters.').max(72, 'Password must be at most 72 characters.'),
  role: z.enum(['seeker', 'employer']),
  company: z.string().trim().min(2).max(100).optional(),
}).refine((v) => v.role !== 'employer' || v.company, { path: ['company'], message: 'Employers must provide a company name.' });

export const loginSchema = z.object({ email, password: z.string().min(1, 'Password is required.') });

const skills = z.array(z.string().trim().toLowerCase().min(1).max(30)).max(15)
  .transform((list) => [...new Set(list)]);

// Fields without defaults: reused as-is for partial updates so an update never resets untouched fields.
const jobBase = z.object({
  title: z.string().trim().min(3).max(120),
  company: z.string().trim().min(2).max(100),
  location: z.string().trim().min(2).max(100),
  type: z.enum(JOB_TYPES),
  remote: z.boolean(),
  salaryMin: z.number().int().min(0).max(10_000_000).optional(),
  salaryMax: z.number().int().min(0).max(10_000_000).optional(),
  currency: z.string().trim().toUpperCase().length(3),
  description: z.string().trim().min(20, 'Describe the role in at least 20 characters.').max(10000),
  skills,
  active: z.boolean(),
});

const salaryOrder = (v) => v.salaryMin == null || v.salaryMax == null || v.salaryMax >= v.salaryMin;
const salaryIssue = { path: ['salaryMax'], message: 'Maximum salary must be at least the minimum.' };

export const jobSchema = jobBase.extend({
  remote: jobBase.shape.remote.default(false),
  currency: jobBase.shape.currency.default('USD'),
  skills: jobBase.shape.skills.default([]),
  active: jobBase.shape.active.optional(),
}).refine(salaryOrder, salaryIssue);

export const jobUpdateSchema = jobBase.partial().refine(salaryOrder, salaryIssue);

const csv = (schema) => z.string().optional().transform((s) => (s ? s.split(',').map((x) => x.trim()).filter(Boolean) : []))
  .pipe(z.array(schema));

export const searchSchema = z.object({
  q: z.string().trim().max(100).optional(),
  location: z.string().trim().max(100).optional(),
  type: csv(z.enum(JOB_TYPES)),
  skills: csv(z.string().toLowerCase().max(30)),
  remote: z.enum(['true', 'false']).optional().transform((v) => (v == null ? undefined : v === 'true')),
  salaryMin: z.coerce.number().int().min(0).optional(),
  sort: z.enum(['newest', 'salary']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10),
});

export const applySchema = z.object({ coverLetter: z.string().trim().max(3000).default('') });

export const statusSchema = z.object({ status: z.enum(APPLICATION_STATUSES) });
