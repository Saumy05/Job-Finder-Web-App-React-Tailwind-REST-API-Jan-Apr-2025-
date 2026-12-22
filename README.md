# Job Finder

A full-stack job board. **Job seekers** search and filter listings, save jobs and apply. **Employers** post jobs, review applicants and move them through a hiring pipeline.

- **Frontend:** React 19, React Router, Tailwind CSS (Vite)
- **Backend:** Node.js, Express 5, MongoDB (Mongoose), JWT authentication
- **Tested against a real MongoDB**, not mocks

> The demo listings, companies and people are fictional.

## Features

**For job seekers**
- Search by title, company or skill, and filter by location, job type, remote or on-site, and minimum salary; sort by newest or highest salary
- Search state lives in the URL, so any search can be shared or bookmarked
- Save jobs, apply with a cover letter, and track each application's status (applied, in review, interview, offer, not selected)

**For employers**
- Post, edit, close, reopen and delete listings
- See applicants with their cover letters and email, and update each one's status
- Dashboard with an applicant count per listing

**Accounts**
- Register as a seeker or an employer; role-based access to every route (API and UI)

## Quick start

You need Node 20+ and a MongoDB instance (a local `mongod`, or `docker run -p 27017:27017 mongo`).

```bash
# 1. Backend
cd backend
npm install
npm run seed                 # optional demo data (see accounts below)
npm run dev                  # API on http://localhost:4000

# 2. Frontend (new terminal)
cd frontend
npm install
npm run dev                  # app on http://localhost:5173
```

Configuration is by environment variables; see [`backend/.env.example`](backend/.env.example). In development everything has a working default. If your database isn't local, set `MONGODB_URI`. If the backend runs on another port, start the frontend with `API_PROXY_TARGET=http://localhost:PORT npm run dev`.

**Demo accounts** (created by `npm run seed`; password `demo-password-123`)

| Email | Role |
|---|---|
| `seeker@demo.test` | Job seeker, with one application and two saved jobs |
| `employer@demo.test` | Employer at Northwind Systems |
| `employer2@demo.test` | Employer at Lumen Studio |

The seed script refuses to run when `NODE_ENV=production`.

## Project structure

```
backend/
  src/
    server.js        Connects to MongoDB and starts listening
    app.js           Builds the Express app (helmet, CORS, body limit, rate limit)
    routes.js        All endpoints: auth, jobs, applications, saved jobs, employer
    models.js        User, Job, Application (Mongoose schemas and indexes)
    schemas.js       Zod validation schemas
    middleware.js    Auth, role checks, validation, error handling
    config.js        Environment configuration
    seed.js          Demo data
  tests/             node:test + supertest against a real MongoDB (51 tests)
frontend/
  src/
    pages/           Jobs, JobDetail, Auth, Seeker pages, Employer pages
    components/      JobCard, FilterPanel, Pagination, Layout/Protected, ui primitives
    context/         AuthContext (session, role helpers)
    lib/             api client, filters <-> URL, formatting
  tests/             vitest (26 tests)
docs/api.md          Full endpoint reference
```

## API at a glance

| | Endpoint |
|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` |
| Public | `GET /api/jobs` (search, filter, sort, paginate), `GET /api/jobs/:id` |
| Seeker | `POST /api/jobs/:id/apply`, `GET /api/applications/mine`, `GET /api/saved`, `POST`/`DELETE /api/jobs/:id/save` |
| Employer | `GET /api/employer/jobs`, `POST /api/jobs`, `PUT`/`DELETE /api/jobs/:id`, `GET /api/jobs/:id/applications`, `PATCH /api/applications/:id/status` |

Full details, query parameters and error formats are in [docs/api.md](docs/api.md).

## Security and design decisions

- **Passwords** are hashed with bcrypt. Passwords over 72 bytes are rejected, because bcrypt would silently truncate them. Login returns the same message for a wrong password and an unknown email, and does the same amount of hashing work either way.
- **Authorization is checked on the server for every route.** Seekers cannot reach employer routes, and an employer can only edit, delete or read applicants of their own listings. The owner of a job always comes from the token, never from the request body.
- **Input is validated with Zod**, with field-level error messages that the forms display. Query-string values are validated too, and search text is escaped before it reaches a regular expression, so queries like `c++` or `(` are safe. Nested query objects such as `?q[$ne]=x` are never parsed, so MongoDB operator injection doesn't apply.
- **Hardening:** `helmet` headers, CORS limited to the configured origin, a 100 KB body limit, a rate limit on sign-in and sign-up (20 per 15 minutes per IP), and no stack traces in responses.
- **Data integrity:** a unique index prevents applying to the same job twice even under concurrent requests. Deleting a job removes its applications and saved references.
- **Production:** the server refuses to start without `JWT_SECRET`; in development it generates a random one.

## Tests

```bash
cd backend && npm test        # 51 tests
cd frontend && npm test       # 26 tests
```

The backend suite starts a real MongoDB (it uses a locally installed `mongod` if there is one, otherwise downloads one) and drives the actual Express app over HTTP. It covers registration and login (including NoSQL-injection payloads and token tampering), every search filter and their combinations, pagination, ownership rules (employers cannot touch each other's listings), the apply, save and status workflows, cascade deletes, closed listings, security headers, CORS, body limits and rate limiting. One test guards against a partial update accidentally resetting fields that weren't sent.

The frontend suite covers the URL and filter logic (including hand-edited URLs), the API client (token handling, error mapping, unreachable server, unavailable storage), formatting helpers and the main components, including that text coming from the API is escaped.

## Limitations

- Tokens are stored in `localStorage`, which is simple but readable by any script on the page. A production deployment would prefer an httpOnly cookie plus CSRF protection.
- Search uses case-insensitive substring matching on a few fields. It is fine for thousands of listings; beyond that, switch to a MongoDB text or Atlas Search index.
- No email verification, password reset or resume uploads yet.
- The UI has not been through a full accessibility audit (forms are labelled and errors are announced, but there has been no screen-reader testing).

## Roadmap

- Password reset and email verification
- Resume upload and company profile pages
- Employer notifications when someone applies
- httpOnly-cookie sessions
- End-to-end browser tests (Playwright)

## License

MIT, see [LICENSE](LICENSE).
