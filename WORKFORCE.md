# Ekipix workforce release

This branch builds on the branded dashboard in ce89d27. It keeps the Next.js App Router, React, Prisma and PostgreSQL stack and the Albanian interface. The company name on a payslip identifies the employer, which can differ from the Ekipix product name.

## Review findings and changes

The original app combined server dashboards, client-side lists and route handlers. Several lists loaded just the first page. Report data exposed raw keys and amounts in cents. Employees had no planning or task views. There was no correction review queue and no private upload flow in the document form. Some queries could replace the employee visibility filter with user-supplied search conditions. Login selected a single account by email even when multiple companies used the same email.

- **Navigation and presentation**. The emerald rail, mint selection, Manrope type and compact section headers extend through the admin and employee areas. Shared metric strips, table labels for phones, form styling, error handling, mobile navigation, loading feedback and print rules keep related views consistent. Calendars, the board, attendance review and payslips use purpose-specific layouts. Some existing list and detail pages retain their structure and use the shared visual updates.
- **People**. Search includes position, phone, email, name and employee number. Filter by department and status. Admins can create or rename departments and change department or position for a selection of employees. Profiles include editable emergency details and a timeline based on hire date and recorded employee changes. Historical changes without audit metadata cannot be reconstructed. Positions remain free text.
- **Attendance and leave**. Multiple company workplaces and a single assigned geofence per employee remain supported. The existing GPS clock is supplemented by attendance history, a calendar, late and early minutes, overtime and a correction queue. Employees enter device-local times. The server uses the company date, guards against stale approvals, retains GPS evidence and logs the review. Leave requests reject overlapping pending or approved dates for the same person. Reviewers see shift conflicts and approved absences in the same visible department. Approval updates balances by calendar year. Existing shifts remain visible for manual reassignment. Allowances are informational and leave counts inclusive calendar days.
- **Planning**. Select a date or department on the monthly schedule. Assign one employee or the active members of a filtered department within the reviewer’s scope. Repeat weekly from 1 to 26 times. One record per employee and date holds either a same-day shift, whole-day availability, unavailability or cancellation. Assignment checks all dates together and rejects conflicting shifts, unavailability or approved leave. Employees set their own availability. Cancel a shift before replacing it. Overnight, split shifts and automatic rostering are outside this version.
- **Tasks**. Managers and administrators assign a project name, priority, deadline and employee. Board and list views share the same tasks. Move work with the stage selector, track completion and post comments with optional private attachments. A project groups tasks by name. There is no separate project budget or dependency model.
- **Pay**. Choose a period and employee, import the month's overtime minutes, review the rate and amounts, then save. The duration of the assigned shift is the overtime threshold. Unscheduled days use company daily minutes, initially 480. Overtime pay in cents is the rounded product of overtime minutes and hourly rate in cents divided by 60. Gross pay equals base plus bonus plus overtime pay. Net pay subtracts deductions. The hourly rate defaults to zero until configured. A payment snapshots its components. Existing rows retain their recorded totals without an invented breakdown. Payroll summaries are scoped across pages. Payslips are available from payment history via the browser print or Save as PDF command. This calculates entered pay components. It does not calculate statutory taxes, run bank transfers or implement a particular jurisdiction’s labor rules.
- **Reports**. Date ranges include both endpoints. Reports cover attendance trends, overtime, availability, team output and paid gross labor costs alongside the existing reports. Department grouping uses current membership and tasks due during the range. Availability counts explicit declarations. Missing attendance rows are not inferred absences. Headcount, stock and compliance are current snapshots. Export displayed rows to CSV or Excel, or use the browser print dialog for PDF. The only new direct dependency is the dynamically loaded Excel writer.
- **Daily operations**. Employee home links to tasks and shifts. Notifications include department or company announcements, unread filtering across pages and per-account preferences. Task and attendance updates share the request preference. Stock assignments support partial returns. Vehicle assignment preserves history and checks active assignments. Maintenance, fleet, inventory, search, requests, messages, users, settings and audit views use the revised interface.

## Access and data

Session cookies identify a server-side session. The database supplies the current user, role and company. Use the optional company slug for sign-in and password recovery if an email is shared across companies. Employee scope is self, manager scope is self plus direct reports, and administrators are company-scoped. Existing manager salary visibility applies to their team. GPS monitoring remains administrator-only. Role checks run in handlers or server pages. No new custom role system is required.

New endpoints include POST /api/schedule, /api/tasks and /api/corrections, GET /api/directory, PATCH /api/employees, POST /api/departments and POST /api/vehicles/[id]. Schedule, task and correction actions use form data. Related records are scoped through their employee and company. List filters are combined with visibility predicates. Reviewers cannot approve their own leave, requests or attendance corrections.

New document uploads and task attachments use private database storage, an 8 MiB limit and PDF, JPEG or PNG type and signature checks. Downloads check the owner's visibility and return private, non-cacheable attachments. Existing stored files still use the legacy reader. New upload clients must send multipart data. Arbitrary storage keys from clients are rejected. Plan database backup capacity and set request-size limits at ingress. File signatures do not provide malware scanning.

## Database rollout

The baseline uses Prisma schema synchronization and has no Prisma Migrate history. The one-time PostgreSQL upgrade in [01-workforce.sql](prisma/upgrades/01-workforce.sql) adds two enums, WorkShift, WorkTask, TaskComment, AttendanceCorrection, PrivateFile, indexes and foreign keys, company hour defaults, user notification preferences and nullable or defaulted payment fields. It is transactional and contains no data deletion or historical recalculation.

1. Back up PostgreSQL and existing file storage. Restore to isolated staging and check the starting schema against ce89d27, including the GPS tables. Skip the SQL if the new schema is already present. Investigate partial upgrades before proceeding.
2. Install with `npm ci`, configure DATABASE_URL and AUTH_SECRET, then run `npm run build`. Apply the following SQL once against an original-schema database before serving traffic. Verify that the diff exits with status 0. The Railway start command already runs `prisma db push`. If that has already applied the changes, run only the diff. Never run the reset or demo seed commands on a populated database.

```sh
npx prisma db execute --schema prisma/schema.prisma --file prisma/upgrades/01-workforce.sql
npx prisma migrate diff --from-schema-datasource prisma/schema.prisma --to-schema-datamodel prisma/schema.prisma --exit-code
```

3. Verify company, employee, payment and attendance counts. Review the company time zone, currency, vacation allowance, daily minutes and overtime rate before payroll use. Run the checks below in isolated staging, then repeat the approved upgrade on the target database. For an application rollback, retain the added columns and tables and run the previous build without schema synchronization. Do not push the old schema over the upgraded database.
4. Configure a strong CRON_SECRET and schedule authenticated POST requests to /api/cron/run with the Authorization header set to Bearer followed by a space and the secret. Daily runs cover overdue unfinished tasks and check-ins open longer than 24 hours, alongside existing fleet and stock reminders. Reminder keys include the recipient. An external scheduler and existing mail provider must be configured by the operator.

## Verification and remaining checks

Use disposable PostgreSQL with the current schema for the integration suites. The flags enable tests that write fixtures. Run them only against an isolated test database.

```sh
npm run lint
npx tsc --noEmit
GPS_TEST_DB=1 WORKFORCE_TEST_DB=1 npm test
npm run build
```

The upgrade was applied to an isolated populated baseline. Counts were unchanged, including 50 employees, 300 payments and 700 attendance rows. Prisma detected no schema drift. The automated suites cover GPS, access rules, calculations, time zones and two-company isolation. Additional local Chromium and HTTP checks exercised sign-in, role denials, shift recurrence and conflicts, task comments, protected downloads, corrections, payroll, leave, reporting, notification preferences, bulk transfers, equipment returns, vehicle assignments and reminder deduplication. These browser checks were run outside the repository.

Before production launch, verify actual phone GPS accuracy and permissions on site, Safari and Android behavior, mail delivery, backup restoration, large data volumes, accessibility and local payroll policy. The app remains Albanian-first. Some selectors still load up to 100 records and large boards and report exports are assembled in memory. The current access model uses application-level tenant scoping. The local tests do not constitute a comprehensive security or compliance audit.

The final local build passed lint, TypeScript and 26 tests in seven suites. Chromium checked 28 administrator views and 12 employee views at widths of 375, 820 and 1390 pixels for horizontal overflow. The profile redirect was checked separately after loading for all three signed-in roles. Mobile login returned to the requested task board. The existing clearly labeled static portfolio demo remains isolated from authenticated workflows and the database.
