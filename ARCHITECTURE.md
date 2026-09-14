# ASLI Conclave architecture

Single origin: Caddy terminates HTTPS and routes /api and /uploads to FastAPI, and everything else to Next.js. PostgreSQL stores all shared state. Browser cookies contain only random opaque session tokens; the database stores their hashes. CSRF protection checks Origin on cookie-authenticated writes. Passwords use scrypt. Email-only participant access is the requested MVP trust model.

## Data and invariants
UUID primary keys and separate permanent random QR tokens. Participants reference companies. Connections reference two participants, with unique owner/contact pairs and a self-contact check. Operational records use one table keyed uniquely by participant, purpose and entitlement; registration, primary meal and primary gift are separate purposes. Scan events are independent audit rows. Session/poll responses have database uniqueness constraints. Participant deletion cascades dependent relationships; company deletion requires reassignment first. Alembic owns schema changes.

## API
/api/auth/* login/logout/session; /api/participants CRUD and opt-in directory; /api/companies CRUD and teams; /api/import preview/confirm; /api/scans resolve/audit; /api/collections confirm idempotently; /api/contacts personal/company leads; /api/sessions RSVP; /api/polls votes; /api/announcements; /api/analytics; /api/uploads.

## Frontend
One application route with role-aware navigation: email entry or staff login; attendee Home, Exhibitors, Scan, Contacts, Badge and Menu; operations Registration/Food/Gifting; admin Dashboard, Participants, Companies, operational counters, Networking, Engagement and Analytics. State is fetched from authenticated REST APIs, never simulated in local storage. The service worker caches only the offline fallback and icons: no personal data, writes or login responses are cached.

## Deferred
Meeting requests, push, live Q&A, ratings and calendar integrations are Phase 2. Storage interface permits an S3 implementation later; local uploads use a persistent Docker volume today. Network is required for business actions; no offline collection queue can accidentally double-issue entitlements.
