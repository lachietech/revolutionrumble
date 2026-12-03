# Bowler accounts and website management

Bowler accounts continue to work through the Nielsen-hosted Revolution API. The public website retains account creation/activation, username and password sign-in, account recovery, password reset and password changes. Entries and reservations remain tied to the signed-in bowler's verified profile.

All authentication requests use `https://personal-website-53mf.onrender.com/revolution-rumble/api/auth/`. The frontend includes credentials and obtains a session-backed CSRF token before mutations. Passwords and email-link tokens are never persisted in browser storage. Setup/reset tokens arrive in the URL fragment and are removed from the address bar after reading.

Nielsen's Revolution API uses the existing database, its own `revolution.sid` session cookie and the original account validation, throttling and email delivery logic. Existing sessions on the previous API host require a fresh sign-in. Cross-site cookies may depend on browser privacy settings, as with the former separate backend.

Website administrators sign in through the [Nielsen Innovations client portal](https://nielseninnovations.com/clientportal/website-admin?site=revolution-rumble). This project has no local admin login, dashboard, account provisioning command or admin backend. Old admin bookmarks and legacy admin recovery links redirect to the portal. Bowler accounts cannot grant portal access; access depends on the client's enabled website assignment.

Backend settings, regression tests and API operation are documented in `personal website/backend/revolution-api/README.md`. Keep all database, session and email credentials on that backend.
