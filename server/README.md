# Campus Crack backend

The Express API uses Neon PostgreSQL through Prisma. Run commands in the server folder using Node 22.17 or later. The React client proxies /api to this service.

## Local use

Run npm ci on a new checkout, npm run build to generate Prisma Client and compile, and npm start or npm run dev. The server reads the ignored .env file. Use APP_ORIGIN for the exact frontend origin and DATABASE_URL for the restricted pooled runtime connection. Never put a database URL in the client. Secrets are not bundled with this repository.

GET /api/health checks the process and configuration. GET /api/ready verifies access to both catalog roots. Without a connection, readiness and catalog queries return 503.

## Database

Migrations 0001_initial, 0002_accounts and 0003_upload_validation have been deployed to Neon. Do not rerun its SQL manually. The initial migration creates eight application tables, two navigation roots, Computer Engineering and six placement tracks. It includes custom integrity triggers, search indexes and the pg_trgm extension. Keep the applied migration unchanged and create a new migration for future changes.

The runtime role campus_crack_api has scoped permissions for catalog reads, folder management, audit inserts, session checks, logout and bookmarks. It also manages file payloads, accounts and sessions. It cannot create schema objects, grant ownership or delete users. Signup leaves role, owner and status out of INSERT statements. PostgreSQL assigns these defaults. No owner password is stored here. Future migrations require a separate, privileged DIRECT_URL provided to the migration process through a secret manager or temporary process environment. Use Prisma migrate deploy with reviewed migrations. Never use reset or db push on the live database. New endpoints may need additional grants. The runtime login is provisioned separately from the SQL schema.

The local database URL uses strict TLS with the ISRG Root X1 certificate from Node's trust store in prisma/isrg-root-x1.pem. Keep trusted roots current if the provider changes its certificate chain.

## Verification

- npm test runs isolated Express tests with mocked Prisma calls.
- npm run test:sql runs the complete initial schema and integrity checks in memory.
- After building, npm run test:live queries the configured database, exercises a folder and audit insert within a transaction and verifies rollback. Run only against a database authorized for this test.

## API

Public endpoints include GET /api/folders/:id, /api/folders/:id/children, /api/items and /api/items/:id. The roots also accept campus and placement. Lists take page and limit with a maximum of 50. Session support includes GET /api/auth/me and POST /api/auth/logout. Signed-in users can use GET /api/saved and PUT or DELETE /api/saved/:id. Admin folder writes are audited.

POST /api/auth/register creates a normal account. Sign in using POST /api/auth/login and update a password using POST /api/auth/password. Password changes revoke existing sessions. The owner is an ADMIN with an immutable flag, not a third role. Only that account can access /api/admin/users, update user roles and status, or read /api/admin/messages. The server rechecks session status on every request. Blocked and inactive users cannot sign in.

Uploads are currently private PostgreSQL FileContent rows with a 25 MB per-file limit. Monitor Neon storage. The admin API supports creating, replacing and deleting individual materials. Deletion removes file bytes and bookmarks in the same transaction. The API serves attachments via authenticated POST /api/items/:id/download. Contact submissions go to the site inbox. Google OAuth, outbound email and B2 are not configured.

Run node tests/accounts.cjs to check the owner and session constraints in memory. tests/connected.mjs uses the built client, headless Edge and the supplied TEST_OWNER_PASSWORD environment variable in a one-off process to exercise real API flows within a transaction that is rolled back. Never commit passwords or put them in the client. Keep production behind HTTPS with a same-origin API reverse proxy.
