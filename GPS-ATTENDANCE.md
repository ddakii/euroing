# GPS attendance deployment

## Existing PostgreSQL installation

Use a backup and test in staging first. This repository has no Prisma migration history. Apply the transactional SQL **once** to an existing database on the pre-feature schema, before deploying the new application. Use a direct PostgreSQL connection with DDL privileges for this step. The new indexes and foreign keys may briefly lock tables.

```sh
npm ci
npx prisma validate
npx prisma db execute --schema prisma/schema.prisma --file prisma/geofencing.sql
npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code
npm run build
```

Expect no schema differences. The script adds nullable assignment and GPS fields, workplaces and rejection records. It preserves prior rows. Do not run a reset or seed. For rollback, revert the application while retaining the additive schema and restrict manual attendance writes on older versions.

## Vercel and operations

- Keep DATABASE_URL, AUTH_SECRET and NEXT_PUBLIC_APP_URL configured for the target environment. Use a pooled application connection where appropriate. Set CRON_SECRET and schedule the existing authenticated POST /api/cron/run daily with a server-side Bearer token. It also runs the existing company jobs. Verify successful runs. The monitor hides attempts older than 30 days and the job physically removes them. No map key is needed.
- Serve over HTTPS and allow same-origin geolocation. Enable precise location on mobile devices. The admin map needs access to tile.openstreetmap.org. Follow the [tile usage policy](https://operations.osmfoundation.org/policies/tiles/). Worker coordinates are never sent to the map service.
- Before rollout, open **Lokacionet e Punës** as an administrator. Choose a point, address, positive radius and checkout rule. Assign workers individually or add a department. Assignment is a snapshot. Each employee has one current location. Reassignment replaces it. Deletion archives the site and clears assignments. Finish active shifts before reassignment or deactivation, or correct them in Prezenca.
- The server reads current settings on every attempt. It accepts a fix up to 30 seconds old with up to 5 seconds of forward clock skew and accuracy within the smaller of 50 m and the configured radius. Disabling the checkout perimeter still requires fresh, accurate GPS. Each action requests one reading. Automatic status refreshes request no GPS.
- Raw coordinates, accuracy, fix time, distance, radius and workplace ID are kept in checkInGps and checkOutGps on accepted attendance. Rejections store employee, action, reason and time only. Review employee notices and retention requirements before rollout. The in-memory 20 requests per minute limit is per instance. Browser coordinates and fix times can be forged. GPS cannot prove physical presence.
- Attendance keeps one record per company-local start date. Overnight shifts are credited to their start date. Hours use rounded elapsed minutes. Weeks start Monday. Corrections use the administrator's browser time zone, so use the company time zone when editing. Enter both intended times when replacing a completed record. The audit log stores before and after values. Existing managers retain corrections for their reports only.

## Verification

Run npm test, npx tsc --noEmit, npm run lint and npm run build. For the database test, point DATABASE_URL at an isolated, migrated test database and run `GPS_TEST_DB=1 npm test`. It creates and removes a temporary company. Next.js also supports `npm run build -- --webpack` where Turbopack cannot bind a local port.

On staging, test permission denial, precise GPS, preview, check-in, checkout and the updated monitor in iPhone Safari and Android Chrome. Verify a radius change takes effect on the next attempt without redeploying.
