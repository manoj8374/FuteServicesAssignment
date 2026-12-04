# Project Change Desk

A small web application for a fictional real-estate developer. Design uploads a revised project brief, AI identifies what changed, an authorised reviewer approves or rejects each change, and Marketing and Sales see the approved changes and receive in-app alerts.

Two independent organisations (Alpha and Beta) run on one codebase.

> **Status**
> - **Live at https://65-0-206-141.sslip.io** (AWS EC2, Mumbai). The login page lists the test accounts.
> - All automated tests pass (41 unit/API tests, 8 browser tests).
> - **OpenAI integration verified** with a real key (`gpt-4o-mini`) on the sample documents, locally and on the live server: it returns the three expected changes with evidence that matches the stored text. The automated tests use a scripted AI so they need no key.
> - **Hours spent:** approximately 5 hours.
> - **Incomplete features:** none of the required features are incomplete. Trade-offs and omissions are listed under [Known limitations](#known-limitations).

## Contents

- [Architecture](#architecture)
- [Setup](#setup)
- [Environment variables](#environment-variables)
- [Test accounts](#test-accounts)
- [Database schema](#database-schema)
- [How the requirements are met](#how-the-requirements-are-met)
- [API](#api)
- [Tests](#tests)
- [Onboarding a new organisation](#onboarding-a-new-organisation)
- [AI usage and cost](#ai-usage-and-cost)
- [Deployment](#deployment)
- [Known limitations](#known-limitations)
- [AI assistance and third-party code](#ai-assistance-and-third-party-code)

## Architecture

```
Browser
  React 18 + MobX (Vite)
  pages/components -> stores -> services -> apiClient
        |
        |  /api  (same origin, httpOnly session cookie)
        v
Node.js + Express
  routes -> controllers -> services -> repositories
        |                     |
        |                     +--> OpenAI API (server-side only)
        |                     +--> S3 bucket (original uploaded files, private)
        v
PostgreSQL 16 (Docker)
```

| Layer | Responsibility |
|---|---|
| **Backend routes** | Map a URL to middleware (authentication, role, validation) and a controller |
| **Backend controllers** | Read the request, call one service, send the response |
| **Backend services** | Business rules, transactions, the AI call |
| **Backend repositories** | SQL only. Every function takes `orgId` as its first argument |
| **Frontend services** | One function per API endpoint; `apiClient.js` is the only file that calls `fetch` |
| **Frontend stores (MobX)** | State, loading and error flags. Services are injected, so tests pass fakes built from fixtures |
| **Frontend pages/components** | Render store state and call store actions |

```
.
├── docker-compose.yml        PostgreSQL for local development
├── Dockerfile                production image: API + built frontend
├── docker-compose.prod.yml   production stack: Caddy (HTTPS), app, PostgreSQL
├── Caddyfile                 HTTPS reverse proxy configuration
├── .env.example              every environment variable, with placeholders
├── .env.production.example   the same for the server
├── sample-data/              the three synthetic TXT documents from the brief
├── docs/screenshots/         backup screenshots of the main screens
├── server/
│   ├── config/organisations.json   per-organisation settings (see Onboarding)
│   ├── migrations/                 SQL schema, applied in order
│   ├── src/
│   │   ├── app.js, index.js        Express app and entry point
│   │   ├── config/env.js           reads and validates env vars once
│   │   ├── db/                     pool, transaction helper, migrate, seed
│   │   ├── middleware/             authenticate, requireRole, validate, upload, rate limits, errors
│   │   ├── routes/ controllers/ services/ repositories/
│   │   ├── ai/                     OpenAI client, prompt + JSON schema, reply parser
│   │   ├── storage/                original files: S3, or a local folder when no bucket is set
│   │   └── validation/ utils/
│   └── tests/                      API tests and the end-to-end test backend
└── client/
    ├── src/
    │   ├── services/ stores/ fixtures/ pages/ components/
    │   └── App.jsx, main.jsx, styles.css
    ├── tests/                      store and component tests
    └── e2e/                        browser tests (Playwright)
```

## Setup

Requirements: Node.js 20.19 or later, Docker Desktop, Git. The browser tests also need Microsoft Edge.

```bash
# 1. Configuration
cp .env.example .env
#    then edit .env: set POSTGRES_PASSWORD (and the same password inside DATABASE_URL),
#    JWT_SECRET, SEED_USER_PASSWORD and, when available, OPENAI_API_KEY

# 2. Database
docker compose up -d

# 3. Backend
cd server
npm install
npm run migrate        # creates the tables
npm run seed           # creates Alpha, Beta, their projects and the test accounts
npm run dev            # http://localhost:4000

# 4. Frontend (second terminal)
cd client
npm install
npm run dev            # http://localhost:5173
```

Open `http://localhost:5173` and log in with one of the [test accounts](#test-accounts). The sample documents to upload are in `sample-data/`.

## Environment variables

All configuration is read from `.env` in the project root (git-ignored). `.env.example` lists every name.

| Name | Required | Purpose |
|---|---|---|
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT` | yes | Used by `docker-compose.yml` to create the database |
| `DATABASE_URL` | yes | Connection string used by the server |
| `JWT_SECRET` | yes | Signs login sessions; at least 32 random characters |
| `SHOW_DEMO_ACCOUNTS` | no | Default `false`. When `true`, the login page lists the test accounts and their password. For demo deployments only |
| `SEED_USER_PASSWORD` | for seeding | Password given to every seeded test account. Quote it if it contains `#` |
| `OPENAI_API_KEY` | for AI | Server-side only. Never sent to the browser or committed |
| `OPENAI_MODEL` | no | Default `gpt-4o-mini` |
| `S3_BUCKET` | no | Private bucket for original uploaded files. If empty, files go to the local folder `UPLOAD_DIR` |
| `AWS_REGION` | with `S3_BUCKET` | Region of the bucket |
| `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | local only | Local development against S3. On EC2 these are left unset and the instance's IAM role is used |
| `UPLOAD_DIR` | no | Default `uploads`; used only when `S3_BUCKET` is empty |
| `AI_TIMEOUT_MS` | no | Default `20000` |
| `AI_RUNS_PER_HOUR` | no | AI comparisons allowed per user per hour. Default `30`; `0` switches the limit off |
| `PORT` | no | Default `4000` |
| `SESSION_HOURS` | no | Default `8` |
| `MAX_UPLOAD_BYTES` | no | Default 2 MB |
| `MAX_DOCUMENT_CHARS` | no | Default `20000`; caps the text sent to the AI |

## Test accounts

Created by `npm run seed` from `server/config/organisations.json`. The password for all of them is the value of `SEED_USER_PASSWORD` in your `.env`; it is stored only as a bcrypt hash and is not in the repository.

| Organisation | Account | Email | Role | Department |
|---|---|---|---|---|
| Alpha | Alpha Designer | `designer@alpha.test` | designer | design |
| Alpha | Alpha Reviewer | `reviewer@alpha.test` | reviewer | none |
| Alpha | Alpha Marketing | `marketing@alpha.test` | marketing | marketing |
| Alpha | Alpha Sales | `sales@alpha.test` | sales | sales |
| Beta | Beta Reviewer | `reviewer@beta.test` | reviewer | none |

On the live demo the server is started with `SHOW_DEMO_ACCOUNTS=true`, so the login page lists these accounts with their password and a button to fill in the form. The setting is off by default, and the password is read from the server's environment, so no credential is in the code or the repository.

Alpha Sales is an addition to the four accounts in the brief, so that Sales alerts can be demonstrated.

Projects: Cedar Heights (Alpha) and Maple Court (Beta).

## Database schema

The full schema is in [`server/migrations/`](server/migrations/) (`001_init.sql`, then two small additions). `npm run migrate` applies each file once and records it in `schema_migrations`.

```
organisations
 ├── users
 └── projects
      └── document_versions
           └── comparisons            one AI run between two versions
                └── changes           one changed fact
                     ├── change_impacts   one row per affected department
                     ├── decisions        approve / reject history
                     └── alerts
                          └── alert_reads per-user read state
departments   reference table: design, marketing, sales
```

| Table | Purpose |
|---|---|
| `organisations` | Name, slug, branding (`brand_color`, `logo_text`) and approval settings |
| `users` | Email, bcrypt hash, `role` (what the user may do), `department` (which alerts they receive) |
| `projects` | Belongs to one organisation |
| `document_versions` | Insert-only. Version number, filename, extracted text, `storage_key` of the original file in S3, uploader, timestamp |
| `comparisons` | Status (`pending`, `completed`, `failed`), error message, attempt count, model and token usage |
| `changes` | Field, old and new value, evidence from both versions, `evidence_verified`, status |
| `change_impacts` | Department, suggested action, `is_inferred` |
| `decisions` | Insert-only. Reviewer, decision, comment, timestamp. `UNIQUE (change_id)` |
| `alerts`, `alert_reads` | One alert per affected department; read state per user |

Integrity rules enforced by the database itself:

- **Organisation isolation:** every table carries `org_id`, and child tables use composite foreign keys such as `(project_id, org_id) -> projects (id, org_id)`. A row cannot reference a parent in another organisation, even if application code had a bug.
- **Versions are never overwritten:** `UNIQUE (project_id, version_number)`, and the code has no update or delete for this table.
- **One decision per change:** `UNIQUE (change_id)` on `decisions`.
- **Consistent department codes:** `users`, `change_impacts` and `alerts` all reference `departments`, so an alert can always be matched to its audience.

## How the requirements are met

| Requirement | Implementation |
|---|---|
| Login | bcrypt password check; JWT in an httpOnly, SameSite=Lax cookie. The token holds only the user id; organisation and role are read from the database on every request |
| Own organisation only | `orgId` comes from the session, never from the URL or body. Every repository query filters on it. Another organisation's resource returns 404 |
| Roles enforced on the server | `requireRole(...)` middleware on each route; the approval service checks the role again |
| Upload TXT or text PDF | Type decided by extension and confirmed against the file's bytes. Empty, binary, oversized, damaged and image-only files return a 400 with a clear message |
| Versions kept | Each upload is a new row with the next version number, assigned under a row lock |
| Original content stored | The extracted text is stored in the database. The original file is stored in a private, encrypted S3 bucket under a server-generated key, and downloaded only through the API after the organisation and role checks. If the database write fails, the stored file is removed |
| Structured AI change summary | OpenAI Structured Outputs: old value, new value, evidence from both versions, affected departments, suggested action. One Zod schema ([`schema.js`](server/src/ai/schema.js)) both constrains the model and re-validates its reply before anything is stored |
| Uncertain or inferred impacts labelled | Each impact has `is_inferred`, shown as an "AI-inferred" label |
| AI inventing a change | The server checks that each value and evidence quote appears in the stored document text. A change that fails the check is flagged "Unverified" and **cannot be approved**, only rejected; this is enforced in the approval SQL itself. No-op "changes" are dropped. The AI never approves anything: only a reviewer can |
| Pending review, approve or reject with comment | Pending-review screen with a status filter; decisions with comments are kept in `decisions` and shown in Decision history |
| Approval cannot be bypassed | One code path: `UPDATE changes SET status = ... WHERE id = ? AND org_id = ? AND status = 'pending'`. If it affects 0 rows nothing else happens. If 1 row, the decision and the alerts are inserted in the same transaction |
| Only approved changes in the feed | The feed endpoint fixes `status = 'approved'` on the server. Marketing and Sales cannot read versions, comparisons or pending changes |
| In-app alerts after approval | One alert per affected department, created inside the approval transaction |
| Invalid files, missing data, AI timeouts | Typed errors and one error handler; the server does not crash. The comparison row is created as `pending` before the AI call and marked `failed` with the reason on error; uploads are untouched and the designer can retry |
| Credentials in environment variables | See [Environment variables](#environment-variables). `.env` is git-ignored |
| Configuration and reuse | Organisation name, branding and approval settings live in `organisations` and are loaded from one config file |
| Automated tests | See [Tests](#tests) |

## API

All routes are under `/api`. Errors always have the shape `{ "error": { "code", "message", "details"? } }`.

| Method and path | Roles | Purpose |
|---|---|---|
| `POST /auth/login` | anyone | Sets the session cookie |
| `POST /auth/logout` | anyone | Clears it |
| `GET /auth/me` | logged in | Current user and organisation settings |
| `GET /projects` | logged in | The organisation's projects |
| `GET /projects/:id` | logged in | One project |
| `GET /projects/:id/versions` | designer, reviewer | Version history |
| `POST /projects/:id/versions` | designer | Upload a document (multipart field `file`) |
| `GET /versions/:id` | designer, reviewer | One version with its stored text |
| `GET /versions/:id/file` | designer, reviewer | Download the original uploaded file |
| `GET /projects/:id/comparisons` | designer, reviewer | Comparisons for a project |
| `POST /projects/:id/comparisons` | designer | Run the AI on two versions |
| `GET /comparisons/:id` | designer, reviewer | Status, error and changes |
| `POST /comparisons/:id/retry` | designer | Re-run a failed comparison |
| `GET /changes?status=&projectId=` | designer, reviewer | Changes in any status |
| `GET /changes/approved?projectId=` | logged in | Approved-change feed |
| `POST /changes/:id/decision` | reviewer | Approve or reject with a comment |
| `GET /decisions` | designer, reviewer | Decision history |
| `GET /alerts` | logged in | Alerts for the user's department |
| `POST /alerts/:id/read` | logged in | Mark an alert as read |
| `GET /health` | anyone | Liveness and database check |

## Tests

Docker Postgres must be running. Tests never touch development data: they create and use a separate database, `changedesk_test`.

```bash
cd server && npm test        # 22 API tests (Vitest + Supertest)
cd client && npm test        # 19 store and component tests (Vitest + Testing Library)
cd client && npm run e2e     # 8 browser tests (Playwright, uses installed Microsoft Edge)
```

| File | Covers |
|---|---|
| [`server/tests/accessControl.test.js`](server/tests/accessControl.test.js) | **Access control:** Beta Reviewer gets 404 for Alpha's project, versions, comparison and changes; a designer cannot approve; Marketing cannot upload, approve or see pending work |
| [`server/tests/workflow.test.js`](server/tests/workflow.test.js) | **Workflow and AI parsing:** version numbering, invalid files, approve then feed then alerts, one decision per change, AI timeout then retry, unusable AI reply, invented changes flagged |
| `client/tests/*.test.js(x)` | Stores against fixture data; the inferred and unverified labels on the change card |
| [`client/e2e/changeDesk.spec.js`](client/e2e/changeDesk.spec.js) | The live-demo sequence in a real browser against the real backend and database |

The browser tests start their own backend ([`server/tests/e2eServer.js`](server/tests/e2eServer.js)). It is the real application with a scripted AI client: the first call times out and later calls return the expected changes, which exercises the failure-and-retry path without an API key.

## Onboarding a new organisation

No code is copied or changed. Add an entry to [`server/config/organisations.json`](server/config/organisations.json) and run `npm run seed` again; the script creates or updates organisations, projects and users and is safe to re-run.

```json
{
  "name": "Gamma",
  "slug": "gamma",
  "branding": { "brandColor": "#b3541e", "logoText": "Gamma Homes" },
  "approval": { "requireRejectComment": true, "requireApproveComment": false },
  "projects": ["Birch Park"],
  "users": [
    { "email": "reviewer@gamma.test", "fullName": "Gamma Reviewer", "role": "reviewer", "department": null }
  ]
}
```

Beta was onboarded this way. It differs from Alpha by configuration only: a different brand colour and logo text, and a comment is required to approve as well as to reject. For 100 organisations the same data would come from an admin screen or API writing to the same tables; the application code is already organisation-agnostic.

## AI usage and cost

- **Where:** only [`server/src/ai/openaiClient.js`](server/src/ai/openaiClient.js) calls OpenAI. The key stays on the server.
- **How:** one chat completion per comparison using Structured Outputs, with the schema generated from the Zod definition in [`schema.js`](server/src/ai/schema.js). The prompt is in [`prompt.js`](server/src/ai/prompt.js). The prompt tells the model to quote evidence word for word, to mark assumed impacts as inferred, and to treat document text as data, not instructions.
- **Validation:** [`parseChanges.js`](server/src/ai/parseChanges.js) re-validates the reply against the same schema and checks every evidence quote against the stored text. Unverified changes cannot be approved.
- **Timeout:** 20 seconds, no automatic retries; a retry is a deliberate user action.
- **Approximate cost:** measured on the sample documents, one comparison uses about 650 input tokens and 350 output tokens and takes about 6 seconds. With `gpt-4o-mini` at roughly $0.15 per million input tokens and $0.60 per million output tokens, that is about $0.0003 per comparison. At the 20,000-character document cap, roughly $0.002. Check current pricing before relying on these figures.
- **Preventing excessive usage:** a configurable cap on AI runs per user per hour (`AI_RUNS_PER_HOUR`, default 30; set to `0` on the live demo so reviewers are never blocked); a document length cap; a pair of versions can only be compared once (failed runs are retried in place); token usage of each run is stored in `comparisons` for monitoring.
- **Diagnosing a timeout:** the comparison row keeps the status, error message and attempt count, and the server logs the provider error.

## Deployment

Deployed on AWS in `ap-south-1` (Mumbai) as one EC2 instance running Docker Compose.

```
Browser --HTTPS--> EC2 instance (t3.small, Ubuntu 24.04, Elastic IP)
                     Docker Compose: docker-compose.prod.yml
                     ├── caddy     ports 80/443, automatic Let's Encrypt certificate
                     ├── app       this repository's Dockerfile: API + built frontend
                     └── postgres  no published port, data on a Docker volume
                          │
                          ├──> S3 bucket (original uploads) via the instance's IAM role
                          └──> OpenAI API
```

| Concern | How it is handled |
|---|---|
| HTTPS | Caddy obtains and renews a Let's Encrypt certificate. The hostname `65-0-206-141.sslip.io` resolves to the instance's Elastic IP, so no domain purchase is needed. HTTP redirects to HTTPS; the session cookie is HTTPS-only |
| Network exposure | The security group allows 80 and 443 from anywhere and SSH only from the deployer's IP addresses. PostgreSQL and the app port are not published |
| Secrets | A `.env` file on the instance with permissions `600`. The database password and `JWT_SECRET` were generated on the server and exist nowhere else. Nothing secret is in the image or the repository |
| S3 access | An IAM role attached to the instance grants `PutObject`, `GetObject` and `DeleteObject` on the one bucket. There are no AWS keys on the server |
| Database schema | The app container runs the migrations each time it starts |
| App process | Runs as a non-root user; Docker restarts the containers after a crash or reboot; `GET /api/health` is the container health check |

To deploy or update, on the instance:

```bash
# first time only: copy .env.production.example to .env, fill it in, chmod 600 .env
docker compose -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.prod.yml run --rm app node src/db/seed.js   # first time, or after editing organisations.json
docker compose -f docker-compose.prod.yml logs -f app                        # diagnose problems
```

Diagnosing an outage: `docker compose ps` shows container health, `logs app` shows server and AI errors, and `/api/health` reports whether the database is reachable.

## Known limitations

- **The database runs on the same instance as the app**, on a Docker volume, with no managed backups or failover. For production it would move to Amazon RDS; only `DATABASE_URL` changes.
- **Single instance:** no load balancer or auto-scaling, and deployments cause a few seconds of downtime.
- **The comparison runs inside the HTTP request.** For large documents or many users it should move to a background job queue.
- **Rate limits are held in memory**, so they reset on restart and are per server instance.
- **A decision is final.** A change cannot be reopened after it is approved or rejected.
- **Evidence verification is a literal text match.** If the AI reformats a value (for example `1200 sqm` for `1,200 sqm`) the change is flagged unverified even though it is real, and so cannot be approved. The designer would re-run the comparison on a new upload.
- **PDF support is text only.** Scanned PDFs are rejected; there is no OCR.
- **No user or organisation management screen.** Onboarding is done through the config file and seed script.
- **No password reset, account lockout or multi-factor authentication.** Login is rate-limited by IP only.
- **CSRF protection relies on the SameSite=Lax cookie**; there is no separate CSRF token.
- **Sessions cannot be revoked individually** before they expire, although deleting a user ends their access immediately.
- **The PDF library (`unpdf`) is pinned to 1.0.6** because newer versions need Node.js 22.

Before an enterprise release I would add: a job queue for AI runs, shared rate-limit storage, audit logging, single sign-on, row-level security in PostgreSQL as a second isolation layer, an admin area for onboarding, monitoring and alerting, and automated backups.

## AI assistance and third-party code

- **AI assistance:** an AI coding assistant was used throughout to help design, write and test this code. I reviewed the code and can explain and modify it.
- **Third-party code:** only open-source libraries installed from npm, listed in `server/package.json` and `client/package.json`. Main ones: Express, pg, bcryptjs, jsonwebtoken, multer, zod, helmet, express-rate-limit, openai, unpdf, React, MobX, React Router, Vite, Vitest, Supertest, Testing Library, Playwright. No code was copied from other projects.

## Screenshots

Captured from the automated browser run (test database, scripted AI), in [`docs/screenshots/`](docs/screenshots/):

| File | Screen |
|---|---|
| `1-login.png` | Login |
| `2-designer-ai-failed.png` | Designer: versions uploaded, AI timeout shown |
| `3-designer-changes.png` | Designer: changes found after retry |
| `4-reviewer-pending.png` | Reviewer: pending review |
| `5-marketing-alerts.png` | Marketing: alert after approval |
| `6-marketing-feed.png` | Marketing: approved-change feed |
| `7-beta-denied.png` | Beta Reviewer denied access to an Alpha project |
