# ASLI Ageing Fest Chennai

A single-domain event PWA using **Next.js + TypeScript, FastAPI, SQLAlchemy, Alembic and PostgreSQL**. Includes mobile attendee and operations experiences and an admin workspace. All demo people and companies are fictional. Demo sessions are explicitly labelled and do not represent the official agenda.

## Implemented

- Registered-email attendee entry, staff password login, opaque HttpOnly sessions, logout/switch account.
- Participant create/edit/admin-only delete, search, type/company/check-in/food/gift/directory filters, sorting, CSV export and validated import.
- Stable random QR tokens, downloadable badge QR, browser camera scanning, purpose-specific results and manual operations search.
- Idempotent registration and single primary meal/gift entitlement, with original timestamps and staff attribution. Separate QR scan audit events.
- Company CRUD under Exhibitors, logos, dynamic tags, nested member management, exhibitor self-management.
- Live-reference personal contacts and company leads with collector attribution, duplicate/self-contact prevention, opt-in delegate directory.
- Official event website embedded with a persistent external-link fallback, lightweight session RSVP, once-only polls, announcements, practical analytics.
- Installable PWA manifest, icons, service worker, offline explanation, responsive layouts, upload validation, Docker and migrations.

Read [ARCHITECTURE.md](ARCHITECTURE.md) for the API and data model. Interactive API documentation is at `/docs` on the internal backend (for local development, `http://localhost:8000/docs`). The public proxy exposes `/api/*`, not the internal docs.

## Quick start with Docker

Prerequisites: Docker Engine with Compose v2. Ports 80 and 443 must be available.

```sh
cp .env.example .env
# Set POSTGRES_PASSWORD to a random URL-safe password in .env.
docker compose up --build -d
docker compose exec backend python -m app.seed
```

Open **http://localhost**. Seed runs only when `DEMO_MODE=true`, and does nothing once staff records already exist. Migrations run automatically when the backend starts. Seed never runs implicitly in production.

Demo access:

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@asli-event.test | admin123 |
| Operations | operations@asli-event.test | operations123 |
| Operations 2 | operations2@asli-event.test | operations123 |
| Delegate | aarav@asli-event.test | No password |
| Exhibitor | priya@asli-event.test | No password |

Credentials are configurable in `.env`, are hashed in the database, and are shown by the UI only when `DEMO_MODE=true`. Seed creates 10 delegates, 3 companies with 3 members each, operational records, 7 connections, 2 polls, 2 announcements, and 3 demo engagement sessions.

## Local development without Docker

Prerequisites: Python 3.12+, Node 22+, pnpm 11.19.0. PostgreSQL is the deployment database. SQLite is supported only as a lightweight local/test option.

Backend, from `backend/`:

```sh
python -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
# PostgreSQL option:
# export DATABASE_URL='postgresql+psycopg://asli:password@localhost:5432/asli'
# Without DATABASE_URL, a local asli.db SQLite database is used.
export DEMO_MODE=true COOKIE_SECURE=false APP_ORIGIN=http://localhost:3000
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Frontend, from `frontend/`, in another terminal:

```sh
corepack enable
corepack prepare pnpm@11.19.0 --activate
pnpm install --frozen-lockfile
pnpm dev
```

Open **http://localhost:3000**. The frontend proxies API/uploads to `http://127.0.0.1:8000`. If using `http://127.0.0.1:3000` instead, set `APP_ORIGIN` to that exact origin. No trailing slash. Different origins are rejected on writes.

```sh
# Frontend production/type check
pnpm typecheck
pnpm build
pnpm start
# Backend tests (from backend)
python -m pytest -q
# Schema evolution (from backend)
alembic revision --autogenerate -m "describe change"
alembic upgrade head
```

For PostgreSQL, use the same migrations. Review generated migrations before deployment. Existing volumes are retained by normal `docker compose down`; do not use `down -v` unless intentionally deleting all database/uploads data.

## Production deployment

1. Create DNS pointing the chosen domain at the Linux server. Open TCP 80/443. Install Docker/Compose.
2. Copy the project and `.env.example` to the server; create `.env` with `DOMAIN=event.example.com`, `APP_ORIGIN=https://event.example.com`, `COOKIE_SECURE=true`, `DEMO_MODE=false`, a random URL-safe database password, and strong staff credentials (12+ characters).
3. Run `docker compose up --build -d`. Caddy obtains and renews TLS certificates automatically for the DNS name. Only Caddy publishes host ports; PostgreSQL and FastAPI stay on the Compose network.
4. Run `docker compose exec backend python -m app.staff_setup` to initialize staff without fictional attendee data. This also updates passwords for configured existing staff. Existing sessions are revoked when this command updates a staff account.
5. Import the actual companies and participants through Admin. Verify a real phone can scan a badge over HTTPS, then test simultaneous scans from two counter devices.
6. Schedule database and upload-volume backups and test restoration before event day. Use a staging database for rehearsals. Monitor `/api/health` and container logs.

The one-origin routing is Caddy → Next.js for UI; Caddy → FastAPI for `/api/*` and `/uploads/*`; FastAPI → PostgreSQL. The frontend can also proxy those paths during development. No separate attendee/admin domains or apps are needed.

The Docker image uses Next.js standalone output. Both app containers run as non-root. Database collection/contact/vote constraints enforce duplicate prevention across workers. The default deployment uses one API worker, so the simple in-memory login rate limiter is consistent within that process. If scaling workers or replicas, use a shared rate limiter or proxy-level limits.

**Email-only participant access is deliberately the requested MVP model:** anyone who knows a registered email can enter that attendee account. Replace it with email OTP/magic links before using the app where verified identity is required. Staff passwords are scrypt-hashed; session tokens are random, hashed server-side, HttpOnly and SameSite=Lax. Sessions last seven days. The staff setup command revokes existing staff sessions when credentials are updated; email login sessions are rechecked for active status on every request.

## CSV workflow

Admin → Delegates → Import CSV → download the template. Required columns: `first_name,email`. Additional columns:

```
last_name,participant_type,phone,designation,organisation,linkedin_url,
profile_image,category,booth_number,company_id,directory_opt_in,active
```

- `participant_type` is `delegate` (default) or `exhibitor`.
- Create a company first; assign its UUID in `company_id` for exhibitor rows. Company IDs can be obtained via the authenticated `/api/companies` response. Company bulk import is a future convenience; the MVP company editor supports all required fields.
- Boolean values accept `true/false`, `yes/no`, `1/0` through server validation.
- UTF-8 CSV, up to 5 MB and 10,000 rows. For large conferences, import in batches.
- Preview validates all rows and performs no writes. Rows with duplicate emails within the same file are errors.
- With “Update existing records” unchecked, existing emails are skipped. With it checked, supplied nonblank fields update the existing record; omitted/blank fields retain their previous values. To explicitly clear an existing value, use the participant editor.
- Confirm reparses and revalidates the CSV; it does not trust the preview. Valid rows are committed and errors are listed with row numbers; error rows can be downloaded as JSON.
- Email matching is normalized to lowercase. Imports and profile edits never regenerate QR IDs. CSV exports neutralize spreadsheet-formula prefixes.

## QR and contacts

Every participant has an independent opaque token (`participant:<random UUID>`). It contains no name, email, phone or sequential identifier. The QR lookup endpoint resolves the current active record and appends a purpose-specific scan event. Operations confirms a separate collection record. Duplicate confirmation returns the original record and timestamp, even if two requests race.

Connections store owner and contact participant IDs only. Company leads are derived from connections owned by company members, with a row per collector/contact relationship. If two team members connect to the same person, both collector relationships remain visible. No personal information is copied into the connection table. Contact profile updates therefore appear on subsequent reads. Directory opt-out removes discovery visibility; existing saved contacts and explicit badge scans still work.

## PWA and camera

Use mobile Chrome or Safari directly, or install through the browser's install/Add to Home Screen action. Camera APIs require HTTPS (localhost is a development exception). The scanner pauses after a detection and offers Scan Next. Permission/no-camera/invalid/unknown/inactive states provide visible messages; counters also support name/email/phone search and QR-token paste.

The app does **not** queue offline check-ins or collection writes. These need the live database to prevent double issuance. The service worker caches only an offline explanation and icons, never profiles, API responses, QR images, login responses or operations. Downloading your own QR is optional for keeping a local copy. Physical-camera and iOS installation checks must be rehearsed on actual venue devices.

## Official event content

The official source is https://annualconclave.asli.org.in/. This app neither scrapes nor duplicates the agenda, speaker or venue CMS. Event Information renders an iframe and always shows an external-link fallback, since cross-origin frame-block detection is unreliable. If embedding is blocked by the source's security headers, the link still opens the official website. Admin session entries store only enough metadata to associate RSVPs and polls. Demo session titles are fictional.

## Configuration

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | SQLAlchemy URL; Compose constructs a PostgreSQL URL; local default is SQLite. Use URL-safe passwords or percent-encode credentials if specifying the URL yourself. |
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | Compose database settings. |
| `DOMAIN` | Caddy public hostname, or `:80` for a local HTTP demo. |
| `APP_ORIGIN` | Exact accepted browser Origin for writes. |
| `COOKIE_SECURE` | `true` in production HTTPS; `false` only for local HTTP. |
| `DEMO_MODE` | Enables demo login hints and permission to seed fictional data. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Staff provisioning configuration. |
| `OPS_EMAIL`, `OPS_PASSWORD`, `OPS2_EMAIL`, `OPS2_PASSWORD` | Operations provisioning configuration. |
| `API_INTERNAL_URL` | Next.js server-side proxy target; set at build for production rewrites. No browser-visible API host is needed. |
| `UPLOAD_DIR` | Local upload root; `/data/uploads` in Compose. |

Upload storage is isolated behind `LocalStorage.save(data,name)`. Images must decode as JPEG/PNG/WebP, be at most 5 MB/20 megapixels, and are re-encoded with metadata removed. The upload volume survives restarts. Add an S3-backed implementation of the same interface when needed; S3 is not implemented in this MVP. Upload URLs are opaque and publicly retrievable by possession of their URL; do not use this media path for confidential documents.

## Verification and remaining deployment work

See [VALIDATION.md](VALIDATION.md) for actual checks and limits. This deliverable is an implemented MVP with a locally running preview, not a claim that a production server has been commissioned. Docker is not installed in the build environment; the Compose stack and live PostgreSQL concurrency must be exercised on the deployment host. HTTPS domain deployment needs a server/domain. No production data has been loaded.

Meeting requests, live Q&A, ratings, push notifications, reminders, S3 storage and calendar integrations are deferred. Keep them separate from the core event counters.

## Revised interface

Admin navigation is Dashboard, Delegates, Exhibitors (companies with nested members), Registration, Food, Gifting, Engagement and Analytics. Networking navigation and exhibitor-networking analytics have been removed.

Live name/email search is available to staff at each counter and to attendees in Scan and Contacts. It searches active registered delegates and exhibitor members; the separate opt-in directory remains filtered. Selecting a search result reveals the current profile and relevant collection or Add to My Contacts action.

My Badge downloads a complete branded PNG ID card, including the supplied ASLI Ageing Fest Chennai logo, name, role, organisation, contact details, photo/initials and permanent QR.

For fastest public sharing options, see [HOSTING.md](HOSTING.md).

## Starting the local preview together

Open `start-local.command` on this Mac (or run `./start-local.command` in Terminal). It builds the frontend, runs migrations, and starts/checks both services. Keep that terminal open while using the local URL. Existing Python/frontend dependencies are required as described above.

The launcher keeps local data and uploads outside the source checkout: in `work/asli-local-data` in this workspace, otherwise in `.asli-ageing-fest-data` beside the project. Override with `ASLI_LOCAL_DATA=/absolute/path`. It preserves an existing database and migrates an older `backend/asli.db` when present. Empty databases receive fictional demo data. It is a local-demo launcher, not a production deployment command.

Do not delete a database file while its server is running. SQLite may retain the removed file through open connections, so reads continue while login and other writes fail. Back up the data directory before cleanup. Health checks now detect a missing SQLite file, and database operational errors return a controlled service-unavailable response.
