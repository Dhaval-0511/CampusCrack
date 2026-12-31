# Deploy Campus Crack

[Return to the project](../README.md) · [Server reference](../server/README.md)

Use one GitHub repository, one Render web service and one Vercel project. The browser calls the same website for pages and API requests. Vercel forwards the API requests to Render, which connects to Neon.

## Database setup

**Existing Campus Crack database** — The first three migrations are already applied. Use its restricted pooled connection for the web service. Keep the TLS options and certificate reference from the working server configuration. Rotate any exposed credentials before release. Skip the fresh database instructions.

<details>
<summary>Fresh development or staging database</summary>

1. Create an empty PostgreSQL 15+ database with support for pg_trgm. Create a restricted login named `campus_crack_api` before running migrations. Have a database operator assign its unique password privately. Keep it separate from the schema owner.
2. In a trusted operator session under `server`, run `npm ci` and `npm run build`. Set `DATABASE_URL` to the restricted connection and `DIRECT_URL` to the privileged direct connection for this database. Verify the target before running `npx prisma migrate deploy`.
3. Migrations 0002 and 0003 add conditional grants. On a new database the operator must also supply the base application permissions. Review and apply these to the new database only.

```sql
GRANT USAGE ON SCHEMA public TO campus_crack_api;
GRANT SELECT, INSERT, UPDATE, DELETE ON "Folder" TO campus_crack_api;
GRANT SELECT ON "Item" TO campus_crack_api;
GRANT SELECT, DELETE ON "Session" TO campus_crack_api;
GRANT SELECT, INSERT, DELETE ON "SavedItem" TO campus_crack_api;
GRANT INSERT, SELECT ON "AuditLog" TO campus_crack_api;
```

4. If this installation needs its first owner, review the fixed account name in `server/provision.mjs` before opening registration. Supply `INITIAL_OWNER_PASSWORD` from a secret manager and run `node provision.mjs` once in the operator session. Clear the privileged connection and bootstrap secret afterwards.
5. Verify readiness, registration, bookmarks and administrative changes against this isolated installation. Test permissions before accepting users.

</details>

Keep schema changes in reviewed migrations. Run future migrations as a separate operator job. Never reset a live database or run owner provisioning on startup.

## 1. Render API

Create a [Render web service](https://render.com/docs/web-services) from the GitHub repository. Use [these monorepo settings](https://render.com/docs/monorepo-support).

| Setting | Value |
| --- | --- |
| Branch | `main` |
| Root directory | `server` |
| Runtime | Node |
| Build command | `npm ci --include=dev && npm run build` |
| Start command | `npm start` |
| Health check | `/api/ready` |
| `NODE_VERSION` | `>=22.17.0 <23` ([version selection](https://render.com/docs/node-version)) |
| `NODE_ENV` | `production` |
| `DATABASE_URL` | Restricted pooled Neon connection from your private server configuration |
| `APP_ORIGIN` | Exact HTTPS origin of your Vercel production site, without a trailing slash |

If you don't know the frontend URL yet, use `https://pending.invalid` temporarily. This blocks browser writes until you set the correct origin. Leave the port to Render. The API uses [Render's environment flag](https://render.com/docs/environment-variables) to listen on all interfaces there and loopback locally.

Deploy. Visit the service's `/api/ready` path and look for `{"status":"ready"}`. Copy the service's HTTPS origin without a path. Keep `DIRECT_URL` and owner passwords out of both hosting projects.

## 2. Vercel frontend

Import the same repository as a [Vercel monorepo project](https://vercel.com/docs/monorepos). Select the [Vite preset](https://vercel.com/docs/frameworks/frontend/vite).

| Setting | Value |
| --- | --- |
| Root directory | `client` |
| Production branch | `main` |
| Node.js | 22.x |
| Install command | `npm ci` |
| Build command | `npm run build` |
| Output directory | `dist` |
| `RENDER_API_ORIGIN` | Your verified Render HTTPS origin ending in `.onrender.com` |
| `VITE_CONTACT_EMAIL` | Optional public contact address |

Set the API origin before deploying. [Programmatic configuration](https://vercel.com/docs/project-configuration/vercel-ts) in [vercel.mjs](../client/vercel.mjs) validates the service URL and creates the [external rewrite](https://vercel.com/docs/rewrites) before the React fallback. Redeploy Vercel after changing it. Treat all VITE-prefixed values as public. Use a separate staging API and database for preview deployments.

## 3. Connect and verify

1. Copy the permanent production origin from Vercel. Set Render's `APP_ORIGIN` to that exact origin and redeploy the service. Pick one canonical domain for sign-in.
2. Visit `/api/ready` through **Vercel**. Expect the same JSON as Render. Refresh `/login` directly and confirm the form loads.
3. Browse as a guest, then try to save and download. Both actions should require sign-in.
4. Register a student, sign in, save an item, refresh and download it. Check that administrative controls are hidden. Sign out and verify the download requires a session again.
5. With an admin account, test publishing and deleting a disposable sample. Confirm a contact message arrives in the protected owner inbox.

| Symptom | First check |
| --- | --- |
| HTML at an API URL | Check the Vercel root and rewrite configuration. |
| Ready returns 503 | Check the restricted connection, TLS settings, grants and both catalog roots. |
| Reads work but writes return 403 | Compare the browser origin with Render's APP_ORIGIN, including the subdomain. |
| Unexpected 429 responses | Check client IP forwarding across both proxies. The default Express rate limiter can group visitors behind one proxy. Verify trusted hops before enabling proxy trust. |

Before opening registration broadly, test proxy rate limits with independent clients. Verify provider upload limits and storage costs, arrange backups and review files before publishing. File format checks provide no malware scanning. The application stores uploads in PostgreSQL and contact messages in the owner inbox.
