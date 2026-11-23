# Authentication implementation

## Current v1 behavior

- Usernames and passwords are used; no public registration, email reset, or SMS reset.
- Passwords are stored with Argon2id hashes. Plaintext passwords are never stored.
- A one-time bootstrap endpoint creates the first administrator only when no ADMIN exists.
- Bootstrap requires the server-only `ADMIN_SETUP_TOKEN`. Generate a long random value, set it in the deployment environment, create the admin, then remove/rotate the token.
- Login issues an eight-hour, HttpOnly, SameSite=Lax cookie. Secure is enabled in production.
- Sessions are signed with HS256 using `SESSION_SECRET`, which must be at least 32 characters.
- Every server-side session read checks the current user status, role, and session version in PostgreSQL. Suspending an account or incrementing `sessionVersion` revokes existing sessions.
- Five failed password attempts trigger a 15-minute username lockout. The counter uses an atomic database increment.
- Admin dashboard and resident route are protected on the server. Residents cannot enter the admin dashboard.
- Logout clears the cookie and redirects to the login screen.

## First administrator setup

1. Provision a fresh PostgreSQL database for this application.
2. Apply the reviewed schema migration.
3. Set `DATABASE_URL`, `SESSION_SECRET`, and a random `ADMIN_SETUP_TOKEN` in the server environment. Do not commit real values.
4. Send a POST request to `/api/auth/bootstrap` with JSON containing `setupToken`, `username`, and a password of at least 12 characters.
5. Sign in at `/login`.
6. Remove or rotate `ADMIN_SETUP_TOKEN` immediately after successful bootstrap.

The bootstrap route is not a public sign-up flow. It is disabled unless the secret is configured and refuses to create a second administrator. A PostgreSQL advisory transaction lock serializes concurrent first-admin requests.

## Important deployment notes

- Do not deploy until the initial Prisma migration and PostgreSQL-specific constraints have been applied and tested in a disposable database.
- Use HTTPS in production.
- Store secrets in the hosting provider's secret manager, not in Git.
- The current lockout is per username. Add edge/WAF/IP-based rate limiting before exposing the login endpoint publicly.
- Password change/reset UI and administrator-managed resident account creation are not yet implemented. Increment `sessionVersion` in the same transaction as a password reset or forced logout.
- Resident data APIs must enforce apartment scoping server-side. The placeholder resident page intentionally exposes no financial data.
- The application has not yet been deployed or connected to production data.
