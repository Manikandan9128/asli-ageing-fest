# Share ASLI Ageing Fest Chennai through a public link

## Recommended: Render for this existing app

Use three Render resources: a Next.js web service, a FastAPI private service, and managed PostgreSQL. The frontend proxies `/api/*` and `/uploads/*` to the backend, so attendees receive one HTTPS `onrender.com` link. Attach a persistent disk to the backend for uploaded photos/logos. Paid services are needed for the persistent-disk approach; do not rely on temporary filesystem storage.

This preserves the current architecture and is the simplest recommendation for this codebase. Render supports Node/Python/Docker applications, private services, PostgreSQL and persistent disks:
- https://render.com/docs/web-services
- https://render.com/docs/deploy-fastapi
- https://render.com/docs/disks

Suggested native-runtime setup after putting this repository in a Git repository:

1. Create managed PostgreSQL. Use its internal URL, changing the scheme to `postgresql+psycopg://` for `DATABASE_URL`.
2. Create a Python private service rooted at `backend`, with build `pip install -r requirements.txt`, disk `/var/data`, and `UPLOAD_DIR=/var/data/uploads`. Start with `alembic upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000`. Set `COOKIE_SECURE=true`, `DEMO_MODE=false`, and the staff provisioning environment variables. Set `APP_ORIGIN` to the frontend’s exact HTTPS URL once assigned.
3. Create a Node web service rooted at `frontend`, Node 22+, with build `corepack enable && pnpm install --frozen-lockfile && pnpm build` and start `pnpm start`. Set `HOSTNAME=0.0.0.0`, `API_INTERNAL_URL=http://<backend-internal-host>:8000` before the build. Render supplies its web-service `PORT` automatically.
4. Run `python -m app.staff_setup` in the backend service shell. Import actual delegates and exhibitor companies/members. For a fictional-data demo instead, set `DEMO_MODE=true` and run `python -m app.seed` on an empty database.
5. Share the frontend HTTPS URL. No purchased domain is needed for the initial link. Confirm login, full badge download, image uploads, and camera scanning on a real phone before sending it to event attendees.

This is a deployment guide, not a provisioned deployment. Provider billing and resource creation have not been performed.

## Vercel is also an option

The simplest Vercel arrangement is **Vercel for Next.js + Render for FastAPI/PostgreSQL/uploads**. In Vercel, select `frontend` as the root and set `API_INTERNAL_URL` to the backend’s HTTPS web-service URL before building. Set the backend's `APP_ORIGIN` to the stable Vercel application URL. Attendees still receive one Vercel link because browser calls use `/api` on that origin.

For this split-provider setup, the Render backend must be reachable by Vercel; a Render-only private service URL will not work. API authorization still applies. Preview deployments with different Vercel origins need deliberate APP_ORIGIN configuration; use one stable demo URL initially.

Vercel also supports FastAPI directly, but that is a serverless deployment and would require adapting the current local upload storage, startup migrations and process-local rate limiting. External PostgreSQL and durable object storage would remain necessary. It is therefore more work than the recommendation above for this existing implementation.

Official documentation: https://vercel.com/docs/frameworks/backend/fastapi

## Existing Linux server

If you already have a server and DNS, the included Docker Compose + Caddy deployment remains a straightforward single-domain option. See README.md. It requires you to operate the server, backups and updates.
