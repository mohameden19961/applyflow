# ApplyFlow

Keep track of every job application, from the first bookmark to the offer: what you applied for, what happens next, and which sources actually lead to interviews.

**Live: [applyflow-seven-phi.vercel.app](https://applyflow-seven-phi.vercel.app)**

[![CI](https://github.com/mohameden19961/applyflow/actions/workflows/ci.yml/badge.svg)](https://github.com/mohameden19961/applyflow/actions/workflows/ci.yml)

![The overview: applications per stage, applications sent per week, upcoming interviews and follow-ups](docs/overview-light.png)

<details>
<summary>More screenshots: dark theme and phone</summary>

![The list of applications in the dark theme](docs/applications-dark.png)

<img src="docs/mobile-overview.png" alt="The overview on a phone" width="300"> <img src="docs/mobile-interviews.png" alt="Upcoming interviews on a phone" width="300">

The names and companies are sample data.

</details>

## Contents

- [Features](#features)
- [Architecture](#architecture)
- [Run it locally](#run-it-locally)
- [Environment variables](#environment-variables)
- [Commands](#commands)
- [Tests](#tests)
- [Deploy to Vercel](#deploy-to-vercel)
- [Security](#security)
- [API](#api)
- [Known limitations](#known-limitations)

## Features

- **Accounts**: sign up, sign in, change the password, sign out on all devices, delete the account and its data.
- **Overview**: applications per stage, applications sent per week, how far applications get, interview rate by source, upcoming interviews, applications that have gone quiet, and recent activity.
- **Applications**: create, edit, view and delete, with five statuses (Wishlist, Applied, Interview, Offer, Rejected).
- **Search and filters**: by any word in the title, company, location, source, description or notes, and by status and work mode. Filters live in the address, so they survive a reload.
- **Interviews**: schedule them in your own time zone, with a meeting link, interviewers and notes. Record afterwards whether they took place.
- **Companies and job descriptions**: company details and notes, and a saved copy of each posting for when the listing is gone.
- **History**: every status change, edit, interview and note, with its date.
- **Desktop and phone layouts, and light and dark themes.**

## Architecture

```text
apps/
  web/               React, Vite, Tailwind CSS, React Router, TanStack Query
  api/               Express, bundled into one Vercel Function
packages/
  shared/            Zod schemas and types used by both sides
prisma/              Database schema, migrations and sample data
api/index.js         The function Vercel runs; it re-exports the bundled Express app
e2e/                 Browser tests
scripts/             The Vercel build script
vercel.json          Build settings, routing and security headers
```

```mermaid
flowchart LR
  B[Browser] -->|"pages and assets"| C[Vercel CDN<br>apps/web]
  B -->|"/api/*<br>session cookie"| F[Vercel Function<br>apps/api]
  F -->|"pooled connection"| P[(PostgreSQL)]
  M[Production build] -->|"migrations<br>direct connection"| P
```

The decisions behind it:

- **One Vercel project, one origin.** The frontend and the API share a domain, so the session cookie is first-party and no CORS setup is needed. Two projects on `*.vercel.app` would count as different sites, and browsers that block third-party cookies would sign everyone out.
- **No permanent server.** The Express app is exported as a request handler. Nothing is kept in memory between requests: sessions are signed cookies, and rate limits are counted in PostgreSQL.
- **One definition of valid data.** The forms and the API validate with the same schemas from `packages/shared`.
- **Rejections remember their stage.** An application rejected after an interview still counts as having reached one, which keeps the conversion figures honest.

## Run it locally

You need [Node.js 24](https://nodejs.org) and a PostgreSQL server. PostgreSQL 16 and 17 are tested.

```bash
git clone https://github.com/mohameden19961/applyflow.git
cd applyflow
npm install

createdb applyflow          # and applyflow_test, to run the tests
cp .env.example .env        # then fill in DATABASE_URL and JWT_SECRET
npm run db:generate
npm run db:deploy
npm run dev
```

Open <http://localhost:5173>. The web server passes `/api` on to the API on port 3001.

To start with sample data, choose the credentials of a new account:

```bash
SEED_EMAIL=demo@example.com SEED_PASSWORD='a password of your own' npm run db:seed
```

## Environment variables

| Variable                   | Where          | Purpose                                                                                                                     |
| -------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`             | Everywhere     | **Required.** PostgreSQL connection used by the API. On Vercel, use the **pooled** URL.                                     |
| `JWT_SECRET`               | Everywhere     | **Required.** Signs session cookies. At least 32 characters: `openssl rand -base64 48`. Changing it signs everyone out.     |
| `DIRECT_DATABASE_URL`      | Vercel         | Direct (non-pooled) URL for migrations. Falls back to `DATABASE_URL_UNPOOLED`, which Neon sets, and then to `DATABASE_URL`. |
| `RUN_MIGRATIONS`           | Vercel preview | `true` applies migrations in preview builds too. Production builds always apply them.                                       |
| `TEST_DATABASE_URL`        | Local, CI      | Database for `npm test`, which **empties it**. Its name must end in `_test`.                                                |
| `E2E_DATABASE_URL`         | Local, CI      | Database for the browser tests, which add accounts to it.                                                                   |
| `PLAYWRIGHT_CHROMIUM_PATH` | Local          | An installed Chromium to use for the browser tests.                                                                         |
| `PORT`                     | Local          | Port of the local API. Defaults to 3001.                                                                                    |

None of them reach the browser. The API refuses to start when a required one is missing or malformed, and names it in the logs.

## Commands

| Command                           | What it does                                               |
| --------------------------------- | ---------------------------------------------------------- |
| `npm run dev`                     | Runs the web app and the API, reloading on changes         |
| `npm run build`                   | Generates the Prisma client and builds both apps           |
| `npm run build:vercel`            | The build Vercel runs: migrations when due, then the build |
| `npm test`                        | Unit and API tests                                         |
| `npm run test:e2e`                | Browser tests against the production build                 |
| `npm run typecheck`               | TypeScript in every package                                |
| `npm run lint` / `npm run format` | ESLint / Prettier                                          |
| `npm run db:migrate`              | Creates a migration after changing `prisma/schema.prisma`  |
| `npm run db:deploy`               | Applies the migrations that a database does not have yet   |
| `npm run db:seed`                 | Creates a sample account                                   |

## Tests

- **API tests** (`apps/api/test`) send real requests to the Express app with a real PostgreSQL database. They cover authentication, access to other users' data, validation, statistics, rate limits and hostile input.
- **Unit tests** cover the shared schemas and the frontend's date, salary and redirect helpers.
- **Browser tests** (`e2e`) run the production build and the bundled function, with the security headers from `vercel.json`. They cover the main flows on desktop and phone, and check every page in both themes with [axe](https://github.com/dequelabs/axe-core).

```bash
npm test                       # needs TEST_DATABASE_URL

npx playwright install chromium
npm run build
npm run test:e2e               # needs E2E_DATABASE_URL, with migrations applied
```

[GitHub Actions](.github/workflows/ci.yml) runs all of them on every push to `main` and on pull requests, together with formatting, linting, type checks and a check that the migrations match the Prisma schema.

## Deploy to Vercel

Everything deploys as **one** Vercel project. `vercel.json` holds the settings, so there are none to enter by hand.

### 1. Import the repository (GitHub integration)

1. On [vercel.com/new](https://vercel.com/new), choose your GitHub account. If the repository is not listed, use the link there to give Vercel's GitHub app access to it.
2. Import `applyflow`. Leave **Root Directory** at the top of the repository (`./`) and the build settings as they are.
3. Add the environment variables from step 3 before you deploy, or deploy now and redeploy once they are set. Without a database, the first build stops at the migrations.

From then on, every push to `main` deploys to production, and every other branch and pull request gets a preview.

### 2. Create the PostgreSQL database

Any PostgreSQL provider works. Pick a region close to your function's region (**Settings → Functions**, Washington, D.C. by default).

**Neon, through the Vercel Marketplace**: in the project, open **Storage**, create a **Neon** database and connect it to the project.

- Keep the default password credentials. OIDC tokens are not supported by this app.
- Leave **Auth** off, as ApplyFlow has its own.
- Do not set a connection name, which would change the names of the variables.

This sets `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct), and both are picked up as they are.

**Supabase**: copy the _transaction pooler_ URL (port 6543) to `DATABASE_URL` and the _session pooler_ URL (port 5432) to `DIRECT_DATABASE_URL`. Add `?sslmode=require&uselibpqcompat=true` to the first one. This encrypts the connection without checking Supabase's own certificate authority, which Node.js does not know.

**Other providers**: set `DATABASE_URL` to the pooled URL, and `DIRECT_DATABASE_URL` to the direct one if they differ.

### 3. Set the environment variables

Under **Settings → Environment Variables**:

| Variable              | Production                          | Preview                              |
| --------------------- | ----------------------------------- | ------------------------------------ |
| `DATABASE_URL`        | Set by Neon, or your pooled URL     | A separate database or Neon branch   |
| `DIRECT_DATABASE_URL` | Only if you do not use Neon         | Only if you do not use Neon          |
| `JWT_SECRET`          | Output of `openssl rand -base64 48` | A different value                    |
| `RUN_MIGRATIONS`      | Not needed                          | `true`, once it has its own database |

New values apply from the next deployment.

> [!WARNING]
> Do not give previews the production `DATABASE_URL`. Every branch would then work on real accounts. With Neon, select **Preview** under **Create database branch for deployment** to give each branch its own copy.

### 4. Deploy and check

Start a deployment from **Deployments → Redeploy**, or push a commit. Then check that:

1. `https://<your-domain>/api/health` answers `{"status":"ok"}`, which includes a query to the database.
2. You can create an account and an application, and still see them after a reload.

### What happens in a deployment

| Part     | Build                                                                 | Result                                                                                    |
| -------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Install  | `npm ci`                                                              | Exactly the versions in `package-lock.json`                                               |
| Database | `prisma migrate deploy` (production, or with `RUN_MIGRATIONS=true`)   | New migrations are applied. If one fails, the build stops and the old version stays live. |
| Backend  | `prisma generate`, then esbuild bundles `apps/api` to `apps/api/dist` | One function, `api/index.js`, which receives every `/api/*` request                       |
| Frontend | `vite build` writes `apps/web/dist`                                   | Static files on the CDN. Other paths return `index.html`, so links into the app work.     |

`npm run build:vercel` runs the last three. To try the whole build on your own machine, use `vercel pull` and `vercel build`.

### Changing the database later

1. Edit `prisma/schema.prisma` and run `npm run db:migrate -- --name what_changed`.
2. Commit the new folder in `prisma/migrations` with the code that needs it.
3. Push. The production build applies it.

Migrations run while the previous version is still serving requests, so remove or rename a column in two deployments: first stop using it, then drop it. Vercel's **Instant Rollback** brings back the code, not the database.

### If something goes wrong

| Symptom                                                    | Cause                                                                                                                     |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| The build stops at `prisma migrate deploy`                 | `DATABASE_URL` is missing for this environment, or migrations go through a transaction pooler. Set `DIRECT_DATABASE_URL`. |
| Every `/api` request returns 500                           | The function's log (**Logs**) names the missing or malformed variable.                                                    |
| `self-signed certificate in certificate chain` in the logs | The provider uses its own certificate authority. See the Supabase settings above.                                         |
| "This request came from another site." when signing in     | A proxy in front of Vercel changes the `Host` header. It has to pass the original one along.                              |

## Security

- Passwords are hashed with Argon2id, using OWASP's recommended settings.
- The session is a signed JWT in a `__Host-` cookie that is `HttpOnly`, `Secure` and `SameSite=Lax`. It lasts 7 days and is renewed while in use. JavaScript cannot read it.
- Every request checks the session against the database, so a password change or **Sign out on all devices** takes effect at once.
- Every query is limited to the signed-in user. Someone else's record looks the same as one that does not exist.
- Changes are only accepted from the app's own origin, on top of the `SameSite` cookie.
- Sign-in, sign-up and password checks are rate limited. Sign-in errors do not reveal whether an account exists.
- A Content-Security-Policy only allows scripts, styles and fonts from the app itself.
- [Speed Insights](https://vercel.com/docs/speed-insights) measures loading times on Vercel only. It is told the kind of page, never which record was open or what was searched for.
- Input is validated on the server, links must be `http` or `https`, and errors never include internal details.

## API

JSON over HTTPS under `/api`. All routes except `health`, `register`, `login` and `logout` need the session cookie. Errors look like `{ "error": { "code", "message", "fields"? } }`.

| Method and path                            | Purpose                                                                                  |
| ------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `GET /health`                              | Checks the API and its database connection                                               |
| `POST /auth/register`, `/auth/login`       | Start a session                                                                          |
| `POST /auth/logout`, `/auth/logout-all`    | End this session, or all of them                                                         |
| `GET`, `PATCH`, `DELETE /auth/me`          | Read, rename or delete the account                                                       |
| `POST /auth/password`                      | Change the password                                                                      |
| `GET /applications`                        | List with `q`, `status`, `workMode`, `companyId`, `sort`, `order`, `page` and `pageSize` |
| `POST /applications`                       | Create; the company is found by name or added                                            |
| `GET`, `PATCH`, `DELETE /applications/:id` | Read with interviews and history, change, or delete                                      |
| `POST /applications/:id/notes`             | Add a note to the history                                                                |
| `GET /interviews`                          | List with `scope=upcoming` or `scope=past`                                               |
| `POST /interviews`                         | Schedule, and move the application to Interview if asked                                 |
| `PATCH`, `DELETE /interviews/:id`          | Change or delete                                                                         |
| `GET`, `POST /companies`                   | List with `q`, or create                                                                 |
| `GET`, `PATCH`, `DELETE /companies/:id`    | Read with applications, change, or delete once it has none                               |
| `GET /stats`                               | Everything on the overview; `today` is the user's date                                   |

## Known limitations

- **No email.** Addresses are not verified, and there is no "forgot password". Both need an email provider. Until then, a lost password can only be reset in the database.
- **No reminders or calendar sync.** Upcoming interviews and follow-ups are shown in the app only.
- **Signing up reveals whether an address has an account**, as in most apps without email verification.
- **Signing out on one device clears its cookie but does not cancel a stolen copy of it.** Use **Sign out on all devices** for that.
- **Rate limits count per network**, so an attacker with many networks gets more attempts. Turn on Vercel's Firewall if that becomes a concern.
- **No file uploads**, such as résumés.
- **English only.** Dates and currencies follow the browser's language.
