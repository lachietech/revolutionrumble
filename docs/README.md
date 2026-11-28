# Setup and Render deployment

The project has three main folders: `frontend`, `backend`, and `docs`. Each application owns its package.json, lockfile, environment example, dependencies, and tests. Root files provide repository configuration and optional npm shortcuts.

## Local setup

Use Node.js 22.12+ (Node 24 recommended). From the repository root:

```sh
npm --prefix backend ci
npm --prefix frontend ci
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Set MongoDB and email credentials in `backend/.env`. The existing local `.env` was moved there during the conversion. Backend secrets never belong in frontend environment files. Move any existing public `VITE_*` analytics settings into `frontend/.env`.

Run these commands in separate terminals:

```sh
npm run dev:backend
npm run dev:frontend
```

Open **http://localhost:5173**. The API runs at **http://localhost:5000**. Frontend requests go directly to `VITE_API_URL`, using credentialed fetch and CSRF tokens. There is no frontend API proxy. Use the same hostname on both services locally, because localhost and 127.0.0.1 are different cookie sites.

The backend loads `backend/.env` regardless of its working directory. Vite reads `frontend/.env`; only `VITE_*` settings are included in the browser bundle. Restart after changing development settings; rebuild after changing frontend production settings.

## Static frontend

The canonical launch origin is `https://revolutionrumble.com.au`. See the [Part 1 release audit](RELEASE-AUDIT.md) for current findings and the go-live checks.

```sh
npm --prefix frontend run build
```

Publish **frontend/dist**. It contains HTML, CSS, JavaScript, and all files from `frontend/public`, including `/static/images/*`. The frontend has no production Node server, Express dependency, start command, or server-side runtime. Vite is used for development and building only. `npm --prefix frontend run preview` is a local build preview, not a production hosting requirement.

The build generates static React HTML and unique SEO metadata for the five stable public routes, noindex HTML for account/admin routes, `robots.txt`, `sitemap.xml`, and copies the committed optimized logo/sharing images. React hydrates matching public pages and loads live API data in the browser. Dynamic event and query-filter pages use the client application; a production Node renderer is not required. Automatic postbuild checks validate the generated SEO files and required image assets. Image optimization is an explicit maintenance task: after changing the source logo, run `npm --prefix frontend run optimize:assets` locally and commit the generated WebP/PNG files. Deployment builds do not import Sharp.

`VITE_SITE_URL` sets the canonical origin (default `https://revolutionrumble.com.au`). `VITE_ALLOW_INDEXING=true` enables public indexing. Set it to `false` for a staging build to generate noindex metadata, a blocking robots file and an empty sitemap. These are build-time settings: rebuild before promoting staging to production. Account/admin pages remain noindex in both modes. Keep backend secrets out of all `VITE_*` values.

The frontend's build-time `VITE_API_URL` must be the public HTTPS API origin, without `/api` or a trailing slash. Example: `https://api.revolutionrumble.com.au`. The client adds `/api/...` for each endpoint. Development defaults to `http://localhost:5000` when no value is supplied.

## Render

Push the repository and create **New → Blueprint** using the root `render.yaml`. It defines:

| Service | Type | Build | Start / publish |
| --- | --- | --- | --- |
| Backend | Node web service, Starter | `npm run deploy:backend` | `npm start` |
| Frontend | Static Site | `npm --prefix frontend ci --include=dev --include=optional && npm --prefix frontend run build` | `frontend/dist` |

Leave **Root Directory empty** for both services. The frontend imports the shared scoring module from `backend/shared/scoring.js` during its build, so the full repository must be available. That module has no database dependencies and is bundled into the static JavaScript. The backend uses the same module for authoritative scoring and advancement.

For a manually configured backend service, use **Build Command** `npm run deploy:backend` and **Start Command** `npm start`, with **Root Directory empty** and **Health Check Path** `/health`. The deployment command installs only backend production dependencies; it does not build the frontend. The start command runs the backend server. Existing manually configured services must have their dashboard commands updated; editing the Blueprint alone does not change a service that is not managed by that Blueprint. Keep the backend environment values below configured in Render.

The Blueprint uses Render's [Static Site configuration](https://render.com/docs/static-sites) and [Blueprint service references](https://render.com/docs/blueprint-spec). A rewrite from `/*` to `/index.html` supports React routes and page refreshes. Legacy `.html` routes redirect in React, preserving query strings.

Provide these backend values when creating the Blueprint:

- `MONGO_URI`: existing MongoDB connection string; allow the backend's Render outbound IPs in Atlas Network Access.
- `FRONTEND_ORIGINS`: exact allowed frontend origins, comma-separated, without paths or trailing slashes. Include every domain actually used, such as `https://revolutionrumble.com.au,https://www.revolutionrumble.com.au` and the static site's Render URL if needed.
- `FRONTEND_URL`: canonical HTTPS frontend origin for setup/recovery links, without a trailing slash. Include it in `FRONTEND_ORIGINS`.
- `RESEND_API_KEY`: account setup, recovery, and security notifications. Admin accounts are provisioned with the server-side command in [Authentication](AUTHENTICATION.md).
- `EMAIL_HOST`, `EMAIL_USER`, and `EMAIL_PASSWORD`: confirmation-email settings as applicable. Adjust `EMAIL_PORT`, `EMAIL_SECURE`, and `FROM_EMAIL` for the provider.

Render generates `SECRET_KEY`. The backend runs in production mode, trusts one Render reverse-proxy hop, and exposes `/health` (503 if MongoDB is disconnected). The Static Site has no server health endpoint. The Blueprint uses `https://api.revolutionrumble.com.au` for frontend `VITE_API_URL`, and includes the existing public VisitPulse settings. Both custom domains must be attached in Render and have working DNS/TLS before launch.

When updating an existing Blueprint, add newly required secret variables manually in the service dashboard. Rebuild the Static Site after changing `VITE_API_URL`. Attach website domains to the Static Site and the API domain to the backend.

## Sessions and custom domains

CORS permits only `FRONTEND_ORIGINS`, sends credential headers, and handles JSON/CSRF preflight requests. Session cookies remain HttpOnly and are Secure in production. Backend authorization and CSRF checks remain required for private and modifying APIs.

For reliable login across browsers, use sibling HTTPS custom domains, for example `www.revolutionrumble.com.au` for the frontend and `api.revolutionrumble.com.au` for the API. Set frontend `VITE_API_URL` to that API origin, backend `FRONTEND_ORIGINS` to the website origins, and backend `SESSION_SAME_SITE=lax`.

Unrelated domains, including separate `*.onrender.com` services, require `SESSION_SAME_SITE=none` (a manual alternative to the Blueprint's sibling-domain configuration). Browsers that block third-party cookies can still block those sessions. CORS settings cannot override that [browser cookie policy](https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/Third-party_cookies). Sibling custom domains avoid this limitation while keeping the frontend entirely static.

The client fetches `/api/admin/session` before displaying admin screens; all private APIs independently enforce authorization. Both login forms use `/api/auth/login` with server-validated roles. OTP endpoints and admin email selectors have been removed. See [Authentication](AUTHENTICATION.md) for setup, recovery, and admin provisioning.

## Password accounts

See [Authentication and rollout](AUTHENTICATION.md) before deploying. Set `FRONTEND_URL`, verify the account email sender, invite the first admin, and let existing bowlers activate their profiles using their registration email. Existing OTP sessions are signed out.

## Tests and retained workflows

```sh
npm --prefix backend test
npm --prefix frontend test
npm test
npm run check
```

`npm test` runs both suites and the static build. `npm run check` also runs frontend lint and formatting checks. Backend tests cover API authorization, sessions, CSRF, CORS, username/password authentication and recovery, registration, reservation ownership, email rendering, and scoring. Frontend tests cover request cancellation, stale responses, resource reloads, duplicate submissions, and credentialed API/CSRF retries. Tests use fixture data and mocked email, never load `.env`, and never connect to a live database.

## React source structure

- `frontend/src/App.jsx` declares routes; `main.jsx` mounts the app.
- `pages/` contains individual route screens, named after the screen they render.
- `layouts/` owns the shared site shell, admin access gate, and account presentation.
- `components/` contains reusable controls and dialogs. Bowler, tournament, and scoring components live in their respective subfolders. Shared components never import route screens.
- `hooks/` owns resource loading, asynchronous actions, and tournament selection. Abandoned resource requests are cancelled, and previous resource data is hidden when the URL changes.
- `config/navigation.js` shares navigation labels and page titles with the shell and analytics.
- `api.js` owns credentialed requests, CSRF handling, and API errors; pages do not duplicate transport logic. `utils.js` contains pure formatting and domain helpers.

Use `npm --prefix frontend run lint` for unused imports, hook rules/dependencies, JSX keys, and other JavaScript checks. Use `npm --prefix frontend run format` to apply consistent formatting, or `npm --prefix frontend run format:check` to verify it. Keep component state local, clean up subscriptions and requests in effects, and move shared UI out of pages before reusing it elsewhere.

The previous frontend-server/proxy tests, combined-server browser runner, its fixture script, syntax-only runner, and custom process launcher were removed. Tests now live with the application they cover. Live database connectivity, browser cookie policies, and real provider mail delivery still need deployment verification.

Public pages, registration, Bowler Hub, admin management, stage scoring, advancement, and email-template editing are retained. Dates use Australia/Brisbane. Database schemas and collections are unchanged; no database migration or reset is needed. Squad capacity retains its existing concurrency model.

## VisitPulse

Set `VITE_VISITPULSE_USERNAME` and `VITE_VISITPULSE_ENDPOINT` on the frontend before building. Clear the username to disable tracking. Register every exact website origin with the central VisitPulse operator under `revolutionbowlingsupplies`, preserving existing registrations. Do not add tracker origins to the portal's `TRUSTED_ORIGINS`.

Tracking honours GPC/DNT, omits credentials and query strings, and fails silently. Verify a collector POST returns 202 and appears in the correct account after deployment.
