# API reference

Base URL in development: `http://localhost:4000/api`. All bodies are JSON. Authenticated routes need `Authorization: Bearer <token>` (the token is returned by register and login).

## Errors

| Status | Meaning | Body |
|---|---|---|
| 400 | Validation failed | `{ "error": "...", "fields": { "email": "Enter a valid email address." } }` |
| 401 | Missing, invalid or expired token | `{ "error": "Please sign in." }` |
| 403 | Signed in, but the wrong role or not the owner | `{ "error": "..." }` |
| 404 | Not found, or a malformed id | `{ "error": "Not found." }` |
| 409 | Duplicate (email already used, already applied) | `{ "error": "..." }` |
| 413 | Body larger than 100 KB | `{ "error": "Request is too large." }` |
| 429 | Too many sign-in / sign-up attempts (20 per 15 min per IP) | `{ "error": "Too many attempts. ..." }` |

Stack traces are never returned.

## Auth

| Method | Path | Body | Notes |
|---|---|---|---|
| POST | `/auth/register` | `name`, `email`, `password` (8-72 chars), `role` (`seeker` or `employer`), `company` (employers) | Returns `{ token, user }` |
| POST | `/auth/login` | `email`, `password` | Same message for wrong password and unknown email |
| GET | `/auth/me` | | Current user |

## Jobs (public)

`GET /jobs` query parameters:

| Param | Example | Meaning |
|---|---|---|
| `q` | `react` | Matches title, company or skills (case-insensitive, treated as plain text) |
| `location` | `berlin` | Substring match |
| `type` | `full-time,contract` | One or more of `full-time`, `part-time`, `contract`, `internship` |
| `skills` | `react,python` | Jobs listing any of these |
| `remote` | `true` / `false` | |
| `salaryMin` | `60000` | Jobs whose top salary is at least this; jobs with no salary are excluded |
| `sort` | `newest` (default) / `salary` | |
| `page`, `limit` | `2`, `10` | `limit` max 50 |

Returns `{ items, total, page, pages }`. Closed listings are never included.

`GET /jobs/:id` returns the job with its poster's name and company. When a seeker is signed in it also includes `saved` and `applied`.

## Seekers

| Method | Path | Notes |
|---|---|---|
| POST | `/jobs/:id/apply` | Body `{ coverLetter }` (max 3000). 409 if already applied; 404 if the job is closed |
| GET | `/applications/mine` | Own applications with job summary and status |
| GET | `/saved` | Saved jobs (closed ones are hidden) |
| POST / DELETE | `/jobs/:id/save` | Idempotent |

## Employers

| Method | Path | Notes |
|---|---|---|
| GET | `/employer/jobs` | Own listings with `applicationCount` |
| POST | `/jobs` | Create a listing. The owner is always the signed-in user |
| PUT | `/jobs/:id` | Partial update (owner only). Set `active: false` to close |
| DELETE | `/jobs/:id` | Owner only. Also removes its applications and saved references |
| GET | `/jobs/:id/applications` | Applicants with name and email (owner only) |
| PATCH | `/applications/:id/status` | `applied`, `reviewing`, `interview`, `offer` or `rejected` (owner of the job only) |

Job fields: `title` (3-120), `company`, `location`, `type`, `remote`, `salaryMin`, `salaryMax` (max >= min), `currency` (3 letters, default USD), `description` (20-10000), `skills` (up to 15, lower-cased and de-duplicated), `active`.
