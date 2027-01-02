# SNM Medical Management System

SNM Medical supports Sant Nirankari Mission's Medical Sewa programme. Volunteers can register and manage their profiles. Medical staff and administrators use the portals to coordinate duties, review registrations, track patient visits and prepare reports.

[Local setup](#local-setup) · [Check the installation](#check-the-installation) · [Development commands](#development-commands) · [API reference](#api-reference) · [Website Content](#website-content) · [Troubleshooting](#troubleshooting)

| Area | Entry point | Main tasks |
| --- | --- | --- |
| Public website | `/`, `/register`, `/login` | Read event information, explore health camps and blood donation drives, register or sign in |
| Medical staff | `/ms-admin/dashboard` | View duty charts, search registrations and access reports |
| Administrator portal | `/admin/dashboard` | Review attendance and department totals, approve registrations, manage patients and maintain master data |
| Website Content | `/admin/content` | Preview, save and publish changes to the website |

## Local setup

Use Node.js 24, npm and Git. The [frontend](frontend/package.json) uses React 19, TypeScript, Vite 7, React Router 7, Redux Toolkit, RTK Query and Tailwind CSS 4. The [backend](backend/package.json) uses Express 5 and mysql2.

**Before starting the API**, obtain access to a TLS-enabled MySQL 8 development database with the application's tables, reference data and stored procedures. The repository does not include a complete database dump or setup script. An empty schema will pass the connection check but cannot serve application requests. Use development credentials and synthetic data.

### 1. Install dependencies

If you already have a checkout, start in its root directory and run the two `npm ci` commands. Each package has its own lockfile.

```sh
git clone https://github.com/Aashish251/SNM_Medical.git
cd SNM_Medical
npm --prefix backend ci
npm --prefix frontend ci
```

### 2. Configure the backend

Create or update `backend/.env`. Replace the example host, account and schema with your development values. The PowerShell example in step 4 supplies `DB_PASSWORD` and `JWT_SECRET` for the current terminal session.

```dotenv
NODE_ENV=development
PORT=5000
FRONTEND_URL=http://localhost:5173

DB_HOST=mysql.example.test
DB_PORT=3306
DB_USER=snm_dev
DB_NAME=snm_dev
DB_POOL_SIZE=10
```

The [MySQL pool](backend/src/config/database.js) verifies the server certificate and hostname, including on localhost. Use the hostname covered by the certificate. If your development server uses a private certificate authority, set `NODE_EXTRA_CA_CERTS` to the path of its trusted PEM file in the shell **before** starting Node. The current pool does not pass `DB_CA_FILE` to mysql2.

### 3. Configure the frontend

Create or update `frontend/.env.development.local` with the API origin. Omit the trailing slash and `/api` because the frontend supplies the request paths.

```dotenv
VITE_API_BASE_URL=http://localhost:5000
```

Vite exposes `VITE_*` values to the browser. Keep database credentials, JWT secrets and Cloudinary credentials on the backend. Never commit local environment files.

Before starting the API with a new database, [initialize Website Content](#content-and-media-storage) once. Existing databases with a website revision are ready to use.

### 4. Start both services

Open two terminals in the repository root. In **terminal 1**, run the following in PowerShell to enter the database password without echoing it and generate a temporary signing secret. Skip either assignment if you already supply that value through your development environment or `backend/.env`.

```powershell
$env:DB_PASSWORD = [System.Net.NetworkCredential]::new('', (Read-Host 'Development MySQL password' -AsSecureString)).Password
$env:JWT_SECRET = node -p "require('node:crypto').randomBytes(32).toString('hex')"
npm --prefix backend run dev
```

The API starts listening after a successful MySQL connection and `SELECT 1`. Generating a new signing secret invalidates existing sessions. Close the terminal after stopping the API to clear the temporary environment variables.

In **terminal 2**, start Vite.

```sh
npm --prefix frontend run dev
```

Open [the website](http://localhost:5173/) or use the address printed by Vite. Sign in with a development account that has the appropriate role.

## Check the installation

| Local URL | What to check |
| --- | --- |
| [API health](http://localhost:5000/health) | The response includes the environment and uptime. |
| [Database health](http://localhost:5000/api/health/db) | HTTP 200 means the connection and test query succeeded. This check does not verify tables or procedures. |
| [Registration options](http://localhost:5000/api/registration/dropdown-data) | The response contains the reference data needed by the registration form. |
| [Swagger UI](http://localhost:5000/api-docs/) | The generated API documentation loads. |

To check the selected development schema and the Master Search procedure, run these read-only queries in a MySQL client connected to that schema.

```sql
SELECT DATABASE() AS selected_schema;
SHOW TABLES;
SELECT ROUTINE_NAME
FROM information_schema.ROUTINES
WHERE ROUTINE_SCHEMA = DATABASE()
  AND ROUTINE_TYPE = 'PROCEDURE'
  AND ROUTINE_NAME = 'sp_master_search';
```

## Development commands

Run these commands from the repository root.

| Command | Purpose |
| --- | --- |
| `npm --prefix backend test` | Run Jest in a temporary copy of the backend source with synthetic database credentials. |
| `npm --prefix frontend test` | Run the Vitest suite once. |
| `npm --prefix frontend run test:watch` | Rerun frontend tests as files change. |
| `npm --prefix frontend run typecheck:strict` | Check application types using `tsconfig.app.json`. |
| `npm --prefix frontend run lint` | Run ESLint. |
| `npm --prefix frontend run build` | Run the build type check and write the Vite build to `frontend/dist/`. |
| `npm --prefix frontend run preview` | Serve the built frontend locally. |
| `npm --prefix backend run generateDoc` | Regenerate `backend/src/swagger-output.json`. The backend build runs this same task. |
| `npm --prefix backend start` | Regenerate Swagger documentation and start the API without nodemon. |

The frontend build uses the API origin configured at build time. Check the intended environment before building. The backend start command runs the API only.

## API reference

The [Express server](backend/src/server.js) mounts the [route modules](backend/src/routes/). Protected requests use an `Authorization: Bearer <token>` header. **Staff** includes medical staff and administrators.

| Method | Path | Access |
| --- | --- | --- |
| POST | `/api/auth/login` | Public |
| POST | `/api/auth/forgot-password-validate` | Public |
| POST | `/api/auth/reset-password` | Public |
| GET | `/api/registration/dropdown-data` | Public |
| POST | `/api/registration/register` | Public |
| POST | `/api/registration/check-email` | Administrator |
| GET, PUT | `/api/dashboard/profile` | Signed in |
| GET | `/api/dashboard/stats` | Signed in |
| GET | `/api/dashboard/summary` | Administrator |
| POST | `/api/search/master` | Staff |
| POST | `/api/search/approve/:regId` | Administrator |
| GET | `/api/dutychart/charts` | Staff |
| GET | `/api/dutychart/entries` | Staff |
| GET | `/api/website-content` | Public |
| GET | `/api/website-content/admin` | Administrator |

### Master Search

[Master Search](backend/src/services/searchService.js) calls the existing ten-parameter `sp_master_search` procedure. The response includes the current page in `data`, plus `total`, `pagination` and `statistics`. The statistics cover **all matching registrations** before pagination.

| Statistic | Matching records |
| --- | --- |
| `totalUsers` | All filtered registrations |
| `activeUsers` | `is_approved = 1 AND is_deleted = 0` |
| `pendingUsers` | `is_approved = 0 AND is_deleted = 0` |
| `deletedUsers` | `is_deleted = 1` |

The service reads the page from the first result set and the counts from the second. For the legacy procedure that returns only rows, the service runs a filtered count query in the same read-only transaction. No additional procedure is required.

## Website Content

In **Administrator Portal → Website Content**, edit banners, About items, contact details, Samagam titles and quotes. The current Samagam provides the homepage title and the headings for Registration, Daily and Master reports. Under **Quotes**, select a featured homepage quote and edit the two My Profile quotes. Clear a profile quote's text to hide it after publication.

1. Use **Preview** to review the changes at desktop and mobile widths.
2. Choose **Save draft** to save work without changing the public pages.
3. Choose **Publish draft** and confirm to publish the entire saved draft across all sections.

Before the first publication, public pages use the bundled content. Under **Version options**, **Restore previous publication** restores the previous public version and keeps the saved draft. If another editor changes the revision, the API returns HTTP 409. Copy any unsaved edits before selecting **Reload latest**, then reapply them to the current version.

### Content and media storage

The [content repository](backend/src/services/websiteContentRepository.js) stores snapshots in MySQL. Each draft has a contact row and ordered banner, About, Samagam and quote rows. The [six website tables](backend/migrations/20270102-website-content.sql) include an append-only history of revisions, editor IDs, timestamps and publication changes. The newest history entry selects the saved draft, current publication and previous publication. Saving and publishing use a transaction and reject stale revisions.

Website uploads require Cloudinary. Set `CLOUDINARY_URL` or all three of `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` and `CLOUDINARY_API_SECRET` on the backend. Photos go to `snm_medical/website`. MySQL stores their URLs. Keep Cloudinary originals available for older versions and back up MySQL. An upload failure leaves the current image unchanged.

#### One-time setup

For an existing site, pause edits on the old API and keep a backup of its content file and images. Run these commands from the repository root with the backend configured for the target database. The first command validates the source offline. The second creates the tables, copies the photos and verifies the saved versions.

```powershell
npm --prefix backend run migrate:website
npm --prefix backend run migrate:website -- --apply
```

The importer reads `backend/var/website-content/content.json` by default. Set `CMS_DATA_DIR` for a different source directory and `UPLOAD_DIR` for legacy uploads. It preserves the existing revision, draft, publication and previous publication. It leaves the source files intact and keeps retired posters in the bundled archive. Repeating the import skips initialized databases. If an upload fails, retry the same command. The importer uses stable image IDs and never overwrites existing Cloudinary assets.

For a **brand-new site** with no saved website file, run `npm --prefix backend run migrate:website -- --empty --apply` instead. This initializes revision 0 and the frontend displays the bundled defaults until the first publication. Start the updated API after setup. It reads and writes MySQL exclusively for Website Content.

**Website images have public URLs as soon as they are uploaded**, even while the draft is unpublished. Only upload images intended for public display.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| MySQL denies access with error 1045 | Verify the host, account, password and account permissions for your connection. A password set in PowerShell takes precedence over `backend/.env`. Stop the backend, re-enter the password in the same terminal and restart it. |
| MySQL certificate verification fails | Check that `DB_HOST` matches the certificate and that Node trusts the issuing CA. Restart Node after changing the trust configuration. |
| Health checks pass but a page reports a missing procedure | Verify `DB_NAME` and the development account's routine access. Obtain the matching schema and procedures from the database owner. |
| API requests or profile images fail | Check `VITE_API_BASE_URL` and restart Vite. If the API port changed, also review the `/api` and `/uploads/website/` proxy targets in [vite.config.ts](frontend/vite.config.ts). |
| The browser reports a CORS error | Check the frontend origin, including scheme and port. `FRONTEND_URL` accepts a comma-separated list of origins. Restart the API after changes. |
| A port is already in use | Stop the previous development server in its terminal or choose another port and update the corresponding URLs. |

## Contributing

Review the [frontend development guide](frontend/docs/README.md), [application routes](frontend/src/app/router/routePaths.ts) and [backend services](backend/src/services/). Include relevant tests and documentation with changes. Keep production data, credentials and private uploads out of commits, screenshots and issue reports.
