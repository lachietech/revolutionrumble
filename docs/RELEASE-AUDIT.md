# Part 1 release audit

> Historical audit of the pre-transfer architecture. The current project is static-only and uses the Nielsen Innovations API; see [current setup](README.md). Backend/admin paths below refer to the former source layout.

Date: 28 November 2026 (Australia/Brisbane). Canonical website: **https://revolutionrumble.com.au**. Public indexing is enabled.

The repository is prepared for a first deployment. Production sign-off remains conditional on the DNS, TLS, database, email and account checks below. This is a source, dependency and local functional audit, not a production penetration test. No deployment, DNS change, live event entry or test email was performed.

## Findings and fixes

| Area | Finding | Result |
| --- | --- | --- |
| Privacy | An unused public email-to-profile lookup could confirm registered email addresses. | Lookup now requires admin authentication before database access. Public ID-based profiles and the signed-in profile continue to work. Regression coverage added. |
| SEO | Public routes shared one generic client-only HTML document and lacked crawl files. | The build now produces static React HTML for Home, Events, Squads, Results and Player stats, with unique metadata. Added robots.txt and a canonical sitemap. No frontend production server is required. |
| Search privacy | Account, entry and admin routes lacked explicit indexing controls. | Generated HTML and Render headers exclude these routes from indexing. The API also sends `X-Robots-Tag: noindex, nofollow`. These are indexing controls; server-side authorization remains the access control. |
| Sharing | Canonical, Open Graph and Twitter metadata were missing. | Added canonical URLs, a 1200 × 630 sharing image, social metadata, and factual Organization/WebSite structured data. Event titles and descriptions update after event data loads. |
| Performance | The main logo was a 16,203 × 11,952 PNG downloaded at 3,713,994 bytes. | Generated an 82,314-byte WebP hero and an 8,428-byte header version. Explicit dimensions and hero fetch priority reduce avoidable download and layout work. Original source artwork is retained. |
| Authentication deployment | An unrelated Render API domain can require third-party cookies, which some browsers block. | Updated deployment target: the website uses the canonical custom domain and the API uses `https://revolutionrumble.onrender.com`, with exact-origin CORS and `SameSite=None; Secure`. Third-party-cookie blocking remains a browser compatibility limitation; verify production sign-in. |
| Configuration | Frontend environment example was missing. | Added the public API, canonical URL, indexing and analytics settings. Backend secrets remain outside the frontend. No tracked `.env` secrets were found. |
| Maintenance | Generated SEO output could regress silently. | Added metadata, canonical, sitemap, staging and injection tests, plus automatic build-output checks. `npm run check` remains the release verification command. |

## Verification

- `npm run check`: lint, formatting, 34 backend tests, 11 frontend tests and the static build pass.
- Automatic postbuild checks verify public HTML headings, a single canonical and title, private-page noindex, sitemap/robots consistency, sharing metadata and obvious secret patterns in generated HTML.
- A real build with `VITE_ALLOW_INDEXING=false` also passes those checks; the final build restores public indexing. The Render YAML is parsed and checked for separate static/API services, the intended service origins and session cookie configuration.
- Headless Edge smoke checks cover 15 routes at desktop and mobile widths, both tournament-editor dialogs, metadata updates, optimized image loading, overflow, React hydration and runtime errors. All 30 route checks pass with fixture API data.
- `npm audit --omit=dev --json` for the backend and `npm audit --json` for the frontend report **zero known vulnerabilities** at audit time. This is advisory matching, not a guarantee of security.
- Existing fixture tests cover role separation, password hashing, CSRF, session rotation/revocation, recovery links, registration ownership, capacity rejection, email escaping and scoring. No production database writes or mail delivery were used for this audit.

## Before go-live

1. Run `npm run check` from the release checkout. Deploy the frontend and backend changes together using `render.yaml`; keep the repository root available to both builds. Publish only `frontend/dist` for the Static Site.
2. Attach **revolutionrumble.com.au** to the Render Static Site. Configure the DNS records Render provides and wait for its TLS certificate. The backend uses its existing **https://revolutionrumble.onrender.com** URL. Render's root-domain setup also handles the `www` alias; confirm it redirects to the canonical root domain.
3. Verify the deployed values, especially when updating an existing Blueprint: `FRONTEND_URL=https://revolutionrumble.com.au`, `FRONTEND_ORIGINS=https://revolutionrumble.com.au`, `SESSION_SAME_SITE=none`, frontend `VITE_API_URL=https://revolutionrumble.onrender.com`, `VITE_SITE_URL=https://revolutionrumble.com.au`, and `VITE_ALLOW_INDEXING=true`. Rebuild the frontend after changing `VITE_*` values.
4. Confirm MongoDB access, required unique indexes, persistent session storage, database backups and an available rollback deployment. Check `https://revolutionrumble.onrender.com/health` reports `ok`; it must return 503 when the database is unavailable.
5. Confirm both admins have replaced their temporary passwords through Account security. Confirm sign-in, sign-out and password changes on the actual custom domains, including Safari or a browser that blocks third-party cookies.
6. Verify the configured sender/domain with the email provider. Test new bowler setup, recovery, and confirmation delivery with an operator-controlled account. Complete a controlled entry/squad reservation and verify admin scoring/results before opening real entries. Local tests mock these external services.
7. Check `/robots.txt` returns plain text and `/sitemap.xml` returns XML on the canonical domain. Check public page source contains its own canonical/title/description, and account/admin responses remain noindex. Verify HTTP and `www` redirect to the canonical HTTPS website.
8. Verify the domain in Google Search Console, submit `https://revolutionrumble.com.au/sitemap.xml`, and inspect the home/events URLs. If VisitPulse remains enabled, confirm the canonical origin is registered with the collector and verify its privacy disclosure and successful delivery.

## Scope and follow-up

- The sitemap contains the five stable public routes. Live tournament data and individual event pages load from the API in the browser; their URLs are discoverable from the events calendar. Event-specific sitemap generation, full event-page static rendering and event-specific non-JavaScript social previews are future work. No live API or database is required during the build, and no stale tournament snapshot is shipped.
- Unknown routes use the SPA fallback and are marked noindex after rendering. The host can still return HTTP 200 for these paths (a soft 404). A noindex `404.html` is also generated. Truly route-aware HTTP statuses need additional edge/server routing; do not present the fallback as a true 404 response.
- Staging uses `VITE_ALLOW_INDEXING=false` followed by a fresh build: noindex metadata, `Disallow: /`, and an empty sitemap. Do not reuse that build for public launch.
- Account emails are queued in-process, not durably; a restart can require the recipient to request a new link. Login counters by IP are per process, while username counters persist in MongoDB. The existing squad-reservation concurrency model has not been load-tested in production. Reassess these before a high-volume event or multiple API instances.
- The CSP retains the existing object/base/frame restrictions rather than claiming a strict script policy. A stricter policy requires an explicit list of API, analytics and font origins and browser verification. The existing [archived CSRF middleware](https://github.com/expressjs/csurf) should be evaluated for a maintained replacement separately; the dependency audit found no currently reported vulnerability, and CSRF regression tests pass.

Google recommends crawlable content and canonicals for [JavaScript SEO](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics). Private pages are allowed to be crawled so their [noindex directives](https://developers.google.com/search/docs/crawling-indexing/robots-meta-tag) can be read. Render serves existing static files ahead of its [rewrite fallback](https://render.com/docs/redirects-rewrites).
