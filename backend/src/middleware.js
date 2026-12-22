import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { config } from './config.js';
import { User } from './models.js';

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/** Wrap an async route handler so rejected promises reach the error middleware. */
export const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export const signToken = (user) =>
  jwt.sign({ sub: String(user._id) }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });

async function userFromRequest(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  try {
    const { sub } = jwt.verify(header.slice(7), config.jwtSecret);
    return await User.findById(sub);
  } catch {
    return null;
  }
}

/** Require a valid token. */
export const authenticate = wrap(async (req, _res, next) => {
  const user = await userFromRequest(req);
  if (!user) throw new HttpError(401, 'Please sign in.');
  req.user = user;
  next();
});

/** Attach req.user when a valid token is present, but allow anonymous access. */
export const optionalAuth = wrap(async (req, _res, next) => {
  req.user = await userFromRequest(req);
  next();
});

export const requireRole = (role) => (req, _res, next) => {
  if (req.user?.role !== role) {
    return next(new HttpError(403, role === 'employer' ? 'Only employers can do this.' : 'Only job seekers can do this.'));
  }
  next();
};

/** Validate and replace req.body / req.query with the parsed zod result. */
export const validate = (schema, source = 'body') => (req, _res, next) => {
  const parsed = schema.safeParse(req[source]);
  if (!parsed.success) return next(parsed.error);
  if (source === 'query') req.validatedQuery = parsed.data;
  else req[source] = parsed.data;
  next();
};

/** Reject malformed ids with a 404 instead of a CastError. */
export const validId = (param = 'id') => (req, _res, next) => {
  if (!mongoose.isValidObjectId(req.params[param])) return next(new HttpError(404, 'Not found.'));
  next();
};

export function notFound(_req, _res, next) {
  next(new HttpError(404, 'Not found.'));
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: 'Please check the highlighted fields.',
      fields: Object.fromEntries(err.issues.map((i) => [i.path.join('.') || 'body', i.message])),
    });
  }
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err?.code === 11000) return res.status(409).json({ error: 'That already exists.' });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON.' });
  if (err?.type === 'entity.too.large') return res.status(413).json({ error: 'Request is too large.' });
  if (!config.isProd) console.error(err);
  res.status(500).json({ error: 'Something went wrong.' });
}
