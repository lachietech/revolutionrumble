# Username and password accounts

Both Bowler Hub and the admin portal use usernames and passwords. Email codes and the admin email selector have been removed. Email is used to establish ownership during initial setup and to recover access; it is not part of normal sign-in.

## Deployment and migration

1. Set backend `FRONTEND_URL` to the canonical frontend origin, such as `https://www.revolutionrumble.com.au`, with no path or trailing slash. Include that origin in `FRONTEND_ORIGINS`. Production requires HTTPS. Setup/recovery links use this trusted setting, never the request's Host or Origin header.
2. Configure a verified account sender with `AUTH_FROM_EMAIL`, or the existing `FROM_EMAIL` fallback. Use `RESEND_API_KEY` for the Resend API, or the existing SMTP settings when that key is empty. Production SMTP requires TLS. Test the sender and delivery before rollout.
3. Deploy backend and the static frontend together. The backend creates the `accounts` and `authattempts` collections and waits for unique indexes before accepting requests. MongoDB permissions must permit those indexes.
4. In the deployed backend's shell, invite at least one admin using the command below. Invitations are not created automatically from old `ADMIN_EMAILS` values.
5. Existing bowlers choose **Create an account or activate an existing profile** on Bowler Hub, enter their registration email, and open the setup email. The email owner chooses a username and password. Matching bowler records, entries, and results are preserved.

Old OTP sessions lose privileges on their next request. Old OTP endpoints return no authentication result and cannot sign anyone in. The retired `adminsessions` collection and OTP fields are no longer read for authentication; their historical data can be removed separately after backup if desired. No tournament-data reset is required. Do not invent passwords for existing users or restore unverified legacy password fields.

`ADMIN_EMAILS` is no longer used to grant access. Existing secrets can remain in the hosting environment temporarily, but removing this obsolete variable avoids confusion. For an existing Render Blueprint, add the new `FRONTEND_URL` variable manually before deploying.

## Admin provisioning and revocation

From the repository root, with the backend environment configured:

```sh
npm --prefix backend run admin -- invite administrator@example.com
```

The recipient receives a 30-minute setup link and chooses their own unique username and password. No password or setup token is passed on the command line or printed in terminal output. For an active account, use **Forgot your username or password?** on the admin login page. Re-running `invite` on a pending account sends a new link; only the latest link works.

To revoke an admin:

```sh
npm --prefix backend run admin -- disable administrator@example.com
```

Disabling prevents login and recovery and invalidates existing sessions and links. The invitation command refuses to reactivate a disabled account. Review disabled records through trusted database administration, or provision a different authorised admin. There is no public admin-registration endpoint and no default administrator password.

## Bowler setup and account ownership

Event entry and squad reservations require a signed-in bowler account. Desktop and mobile **Enter an event** links open `/enter`: guests see the sign-in/account-creation panel, while authenticated bowlers go to the events page. Event-specific `/register?tournament=...` links require sign-in and preserve the selected event. Completing new bowler account setup links back into this entry flow. An admin-only session cannot enter a tournament; use a bowler account.

The entry form starts with the signed-in profile and a read-only verified email. The server binds new entries to the account's linked bowler ID and email, rejects a different submitted email, and does not create guest profiles. Expired authentication returns the entry flow to sign-in. Public calendars, squads, and results remain available to browse.

Setup starts with an email ownership link. Usernames and passwords are chosen only after opening it, preventing someone from pre-registering a victim's email with an attacker-known password. A bowler account is linked to the existing profile for the verified email, without overwriting the name, phone, or tournament history. If there is no profile yet, one is created for that mailbox.

Usernames are case-insensitive, globally unique, 3–32 characters, and start with a letter or number. Subsequent characters may also include dots, underscores, and hyphens. Admin and bowler accounts have separate roles and email identity records; the same mailbox can own one account of each role, with different usernames. The account role is set on the server and cannot be chosen during public setup.

## Recovery and password changes

**Forgot your username or password?** sends an email for the selected login portal. If an eligible account exists, the email includes the username and a reset link. Requests give a generic response regardless of account existence or email-delivery outcome. Pending invited accounts receive a setup link instead.

Links expire after 30 minutes, are stored only as SHA-256 hashes, and are consumed atomically when credentials are saved. Requesting a new link replaces the previous one. Explicit delivery failures invalidate the failed token. Recovery does not sign the user in automatically. Successful reset invalidates all earlier sessions and outstanding links and sends a password-change notification.

Signed-in users and admins can open **Account security** to change their password. The current password is required. A successful change signs out every session, including the current browser, and clears outstanding reset links. The user then signs in with the new password.

Tokens use URL fragments, which are not sent in HTTP requests or Referer headers. The frontend removes the fragment after reading it and keeps the token only in memory. Refreshing a setup/reset page requires reopening the full email link or requesting a new one. Never paste token-bearing URLs into analytics, tickets, or logs.

Account-email tasks run after a generic response so mail-provider latency cannot expose account existence. Tokens persist in MongoDB, but an interrupted email delivery must be requested again; this is not a durable email queue. Graceful shutdown drains outstanding tasks. Operational logs report delivery-task failures without mail bodies or tokens.

## Passwords and sessions

Passwords accept 15–128 Unicode characters, including spaces, without trimming or arbitrary character-composition rules. A small local blocklist and predictable-pattern checks reject obvious common passwords, repeated characters, and simple sequences. This is not an exhaustive breached-password database. Password managers, autofill, and paste are supported. There are no scheduled password-expiry requirements.

Passwords use Node's asynchronous scrypt with a random 128-bit salt, `N=131072`, `r=8`, `p=1`, and a 64-byte derived key. Verification uses a timing-safe comparison; unknown accounts perform equivalent hash work. The service allows two concurrent hash operations and bounds its waiting queue to control memory use on small instances. These settings follow [OWASP's password-storage guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).

Login is limited by IP and by a MongoDB-backed, hashed username/role bucket (10 attempts per 15-minute bucket). Account-email requests have both IP and per-email/role limits. The persistent buckets work across API instances and expire automatically. The IP limiter is process-local. Successful login clears the account's current failure bucket. Password changes have their own attempt limit. Limits deliberately allow temporary account denial under sustained attacks; password recovery remains a separate flow.

Sessions are stored server-side in MongoDB. Login regenerates the session ID and CSRF secret while retaining an owned squad reservation. The server checks account status, role, and authentication version on every authenticated request. Admin sessions expire after 30 minutes idle or 8 hours absolute; bowler sessions after 2 hours idle or 24 hours absolute. A browser has one signed-in account/role at a time. Logout destroys the entire session.

Cookies remain HttpOnly, Secure in production, and subject to the configured SameSite policy. CORS allows only configured frontend origins, and all modifying endpoints require CSRF. For reliable cookies with a static frontend, use sibling HTTPS custom domains and `SESSION_SAME_SITE=lax`; separate Render subdomains require `none` and can be blocked by browser third-party-cookie policies. See [deployment setup](README.md).

Recovery behavior follows [OWASP's recovery guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html). Authentication tests cover hashing, role isolation, profile ownership, throttles, session rotation/revocation, expired links, concurrent token replay, duplicate usernames, delivery failures, and removal of OTP access. Tests use fixture persistence and mocked mail; they do not prove live database index behavior or actual provider delivery. Verify both in staging before production rollout.

Structured `auth.*` security events record successful/rejected/throttled logins, setup, password changes, logout, and session revocation. They include timestamp, client IP, and account ID/role where known, without usernames, email, passwords, cookies, or tokens. Apply your normal restricted-access log retention policy to these operational logs.
