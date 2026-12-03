# Setup and deployment

## Architecture

Revolution Rumble is now a static website, like Sandgate Seniors. All tournament, registration, scoring, account and email handlers live in `personal website/backend/revolution-api/`. Nielsen's portal contains the transferred administration screens. This directory no longer contains a backend or administrator account tooling.

The public API is `https://personal-website-53mf.onrender.com/revolution-rumble/api`. Requests retain credentials, session cookies and CSRF protection. The existing database and collection names are unchanged; removing this project's server files does not delete database records.

## Local frontend

Use Node 22.12 or newer:

```sh
npm --prefix frontend ci
npm run dev
```

The default connection goes directly to Nielsen's hosted API. For an entirely local stack, run the Nielsen backend from the personal website project, and set the following public build value in `frontend/.env.local`:

```dotenv
VITE_REVOLUTION_API_URL=http://localhost:5000/revolution-rumble/api
```

Production and development defaults both use the hosted API. `VITE_REVOLUTION_API_URL` takes precedence over the legacy `VITE_API_URL`; legacy values without `/api` remain supported. Never add database, email or session credentials to frontend environment files.

The Nielsen backend must allow the exact frontend origin in `REVOLUTION_FRONTEND_ORIGINS`. A hosted backend must explicitly allow a local development origin before local sign-in or registration can work against it. Use the local backend otherwise.

Other public values are described in `frontend/.env.example`. Keep `VITE_SITE_URL=https://revolutionrumble.com.au`. Use `VITE_ALLOW_INDEXING=false` for staging builds. VisitPulse settings remain public build configuration.

## Deployment

`render.yaml` defines only the static frontend. Build with `npm --prefix frontend ci --include=dev --include=optional && npm --prefix frontend run build`; publish `frontend/dist`.

1. Deploy the Nielsen backend first with the original database and email credentials under the names documented in `personal website/backend/revolution-api/README.md`.
2. Verify its `/revolution-rumble/health` endpoint and public tournament data.
3. Deploy this static website with `VITE_REVOLUTION_API_URL=https://personal-website-53mf.onrender.com/revolution-rumble/api`.
4. Verify bowler sign-in, account emails, entries, squad reservations, results and portal management. Retire the old standalone backend service in Render once these checks pass.

Removing the former Node service from this blueprint does not itself confirm that an existing live service has stopped. No live service or database was changed by the repository cleanup.

Known admin addresses have hosting redirects, static redirect documents and client-side fallback redirects to Nielsen's portal. The remaining `/*` rewrite serves public React routes.

## Checks

```sh
npm run check
```

This runs lint, formatting checks, frontend tests, a production build, public SEO checks and all legacy admin redirect checks. Backend regression tests run in the personal website project:

```sh
node --test backend/revolution-api/tests/*.test.js backend/client-apps-api/tests/*.test.js
```

Release and security audit documents describe the historical pre-transfer architecture; use this guide for current setup.
