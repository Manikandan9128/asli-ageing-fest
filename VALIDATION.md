# Validation — 14 September 2026

## Passed

- 16 automated backend tests: attendee login/rejection/logout, QR lookup and inactive/unknown handling, purpose authorization, all three idempotent counters, live contact updates, duplicate/self-contact prevention, admin-only deletion, company lead aggregation, directory contact creation, 500-row CSV preview/import and permanent-QR updates, profile privilege boundaries, poll vote uniqueness, RSVP updates, CSRF rejection, upload rejection, company CRUD/tags/ownership and persistent login metrics.
- Two simultaneous collection requests on separate SQLite connections return one database record and the same original timestamp. PostgreSQL uses the same unique constraint and transaction handling, but its live concurrency path has not been exercised here.
- Alembic migrations applied successfully to the local database. `alembic check` reports no schema drift.
- Next.js optimized production build and TypeScript checking succeeded. Root route is 25.6 kB, first-load JS approximately 128 kB; camera library is loaded on demand.
- In-browser attendee login/logout, mobile badge QR rendering at 390×844, exhibitor browsing/team profiles, adding a contact and propagated Added to Contacts state.
- In-browser operations login, mobile counter navigation, manual name search, meal confirmation, Scan Next and repeat collection with original timestamp.
- Production-built frontend reload succeeds with session persistence.
- Compose YAML parses with the four intended services and persistent volumes. This is syntax validation, not a container execution test.

## Not verified in this environment

- Docker image build and full PostgreSQL/Caddy deployment: Docker is not installed.
- Public domain/TLS: no deployment server/domain was supplied.
- Physical camera scanning, browser permission behavior and installation on real iOS/Android devices. The browser camera integration and fallbacks are implemented; venue devices need rehearsal.
- Source website iframe compatibility across browsers. The external-link fallback is always present.
- Sustained event-scale load, production backup restore and venue network capacity.

## Scope deferred by design

Meeting requests, push notifications, live Q&A, speaker ratings, session reminders, calendar integration, S3 storage and bulk company import. The source contains the requested local storage abstraction and minimal session engagement layer; the official ASLI website remains the source for event content.

The implementation is a working MVP, not a production-readiness certification. Use the README deployment and rehearsal steps before event day.

## Requested Ageing Fest revision

- 17 backend tests passed, including full-name/email search across active delegates and exhibitor members, self exclusion, inactive exclusion and contact creation from results.
- Browser verified simplified admin navigation, company-first Exhibitors with nested add/edit/delete member controls, full-name dropdown selection opening registration confirmation, and exhibitor email lookup followed by Added to Contacts.
- Supplied logo is used in navigation, login, badges, metadata and PWA icons. Badge download now renders the complete branded PNG card rather than the QR alone. The download button was exercised without a visible app error; real mobile download behavior remains a deployment rehearsal item.
- Optimized frontend build and TypeScript checks passed for the revision.

- Full ID-card generator exercised with a canvas test harness; produced a 900-pixel-wide PNG containing the supplied logo, all profile fields, QR and footer. Generated image visually inspected with no clipping.

## 15 September: local database failure

Reproduced HTTP 500 during login: `attempt to write a readonly database`. The backend retained open descriptors to the unlinked `backend/asli.db`. The initial network-restricted reachability check was misleading; both processes were still running.

18 backend tests pass, including a regression test for deleting an open SQLite database. Eight API-client cases pass for JSON, authentication errors, server/gateway failures and network errors. The optimized frontend build passes. Added a combined launcher with separate local data storage. Restoring the deleted database requires a backup or permission to reset demo data; the old backend remains running pending that decision.
