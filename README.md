<p align="center">
  <img src="public/logo.svg" alt="DealForge CRM logo" width="96" height="96" />
</p>

<h1 align="center">DealForge CRM</h1>

<p align="center">
  <strong>AI Sales, Billing &amp; Lead Management</strong><br />
  An open-source, enterprise-style CRM built with Next.js, Prisma, MongoDB Atlas and NextAuth.
</p>

<p align="center">
  <a href="https://nextjs.org"><img src="https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&amp;logoColor=white" alt="Next.js" /></a>
  <a href="https://www.typescriptlang.org"><img src="https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&amp;logoColor=white" alt="TypeScript" /></a>
  <a href="https://www.prisma.io"><img src="https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&amp;logoColor=white" alt="Prisma" /></a>
  <a href="https://www.mongodb.com/atlas"><img src="https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&amp;logoColor=white" alt="MongoDB Atlas" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-Apache%202.0-blue.svg" alt="License: Apache 2.0" /></a>
</p>

DealForge CRM is built with **Next.js (App Router)**, **Prisma**, **MongoDB Atlas**, and **NextAuth (Auth.js v5)**. It covers sales pipeline management, proposals, role-based access control, recurring/installment/milestone billing, invoice generation & tracking, email notifications via Resend, and an in-process **node-cron** scheduler for billing and reminder automation.

## Features

### Sales & CRM
- **Leads & clients** — directory, Kanban pipeline, lead workspace, creation, editing, reassignment, status changes, bulk actions, archive, client editing, activity timeline and audit trail.
- **Conversations** — per-lead threads across channels, message composer, automatic `NEW → CONTACTED` transition when a client replies.
- **Follow-ups** — scheduling, completion, rescheduling, plus automated due-today and overdue alerts from the scheduler.
- **Meetings** — simulated audio processing flow (no real upload/transcription) that stores editable AI-style analysis on the lead timeline.
- **Proposals & packages** — admin-managed catalog, proposal builder, client-side PDF export, statuses (`ACCEPTED`/`REJECTED` update lead status), one-click "create draft invoice from proposal".
- **AI assistant** — server-side Gemini calls (replies, summaries, chat, meeting analysis, follow-up suggestions, proposal drafts) with deterministic client-side fallbacks when `GEMINI_API_KEY` is absent.


### Dynamic lead stages
- Stages are database records, fully editable from **Settings → Lead Stages**: name, code, description, color, order, show/hide in Kanban, default stage, won/lost/closed flags.
- Optional automation roles (`NEW`, `CONTACTED`, `FOLLOW_UP_SCHEDULED`, `WON`, `LOST`, `UNASSIGNED`, `ASSIGNED`) drive automatic transitions. Roles can be transferred to another stage from the UI.
- Stages with leads, the default stage, and role-mapped stages are **blocked** from deactivation/deletion. Move leads or reassign the role/default first. Delete/deactivate is only allowed when unused and unprotected.

### Brands, developers & unified channels/sources
- **Brands** — multiple business entities with logo/color and optional invoice identity (legal name, address, billing email/phone, tax ID, bank details, invoice prefix, footer). Brand is an attribute/filter/report dimension with **no visibility restrictions**.
  - Brands are assigned to leads, clients, proposals, billing plans and invoices. Invoice numbering is per brand (e.g. `DF-2026-0001`, `DCL-2026-0001`), and invoice PDFs/emails/public links use the brand’s identity.
  - Brand filters appear on leads, pipeline, reports, billing plans and invoices.
  - Admins can delete any brand, including the default: records using it move to the current/new default brand (or are unassigned when deleting the last brand), and the default role is promoted automatically.
- **Developers** — directory-only records (name, email, phone, avatar, color, skills, active, order). One developer can be assigned to many clients (`Client.developerId`); no login or notification is created for developers. Developer is a filter/report/export dimension on leads, reports, billing plans and invoices. Settings → Developers supports add/edit/deactivate/delete (delete only when no clients are assigned).
- **Channels & Sources** — one unified catalog replacing the old separate lead sources and hardcoded channel enums. Fields: name, code, icon, color, active, order, `canBeChannel`, optional brand.
  - Lead and Client have a single **Source / Channel** dropdown showing all active catalog entries.
  - Messaging, conversation and follow-up channel pickers only show active entries with `canBeChannel`.
  - Catalog entries in use cannot be deleted; deactivate instead.
  - Settings → Channels & Sources manages the whole list.

### Import & export (CSV / Excel)
- New **Import / Export** page under the main navigation.
- Export accessible **Leads**, **Clients** and **Invoices** as Excel (`.xlsx`) or CSV, scoped by role/data access.
- Import **Leads** and **Clients** from Excel or CSV:
  - Leads support brand, pipeline stage, source/channel, developer, assigned salesperson, priority, expected value, currency, client details and notes.
  - Clients support brand, source/channel, developer and billing details.
  - Existing clients are matched by email; existing leads are matched by optional Lead Number and updated.
  - Row-level validation with a summary (created/updated/failed) and per-row error messages. Maximum 8MB / 2000 rows per file.
- Downloadable **sample Excel and CSV templates** are available from the Import/Export page. Excel templates include an “Instructions” sheet with the current brands, stages, sources, developers, salespeople and countries. Static reference copies also live in `public/templates/`.


### Roles & permissions (RBAC)
Permissions are enforced **server-side** in every API/service and **reflected in the UI** (sidebar, actions, routes) via a central capability map (`src/lib/permissions.ts`). Roles are re-read from MongoDB on each request, so role changes and deactivations take effect immediately.

| Role | Scope |
| --- | --- |
| **ADMIN** | Everything: all sales data, users & roles, master data/settings, billing, invoices, payments, audit logs. |
| **MANAGER** | All leads/clients/proposals, reassign & archive leads, team reports, view billing/invoices. No user management, master settings or audit logs. |
| **SALES** | Only assigned leads and related clients, messages, follow-ups, meetings, proposals; read-only billing/invoices for own clients. No settings or user management. |
| **FINANCE** | Full billing: plans, milestones, invoices, payments, reminders, invoice settings. Read-only sales context (leads/clients/proposals) and financial reports. |
| **VIEWER** | Read-only access to leads, conversations, follow-ups, proposals, packages, billing, invoices and reports. |

Guard rails: admins cannot demote/deactivate the last active admin or themselves; sales users can only edit their own profile contact fields; finance/viewer are blocked from all sales mutations; managers are blocked from user/settings/packages management.

### Billing plans
- **Recurring subscription** — fixed amount per cycle (monthly / quarterly / yearly), start date, optional end date, auto-renew, automatic invoice generation each cycle.
- **Installments / tranches** — split a contract value into any number of tranches with amounts and due dates; invoices are pre-scheduled (issued 7 days before due, or on plan start if sooner).
- **Milestones** — create milestones with amount, description and target date; workflow: `PENDING → IN_PROGRESS → COMPLETED → APPROVED`. Approving a completed milestone automatically generates its invoice (and can be regenerated if voided first).
- Plan lifecycle: activate (recurring drafts), pause, resume, complete, cancel. Completing/cancelling voids future scheduled invoices while keeping paid/issued invoices intact.
- A client can have multiple plans (e.g. a recurring retainer plus a separate milestone project).

### Invoices, payments & tracking
- **Generate invoices** manually (dynamic line items, discount, tax, terms, due date), from a proposal, from a subscription cycle, from installment tranches, or from approved milestones.
- Sequential unique invoice numbers (`INV-YYYY-0001`) via an atomic counter; configurable prefix in invoice settings.
- **Document view & PDF** — printable invoice sheet and jsPDF download (company header, bill-to, line items, totals, payment instructions, terms, tax ID).
- **Statuses** — `DRAFT → SCHEDULED → SENT → PARTIALLY_PAID / PAID / OVERDUE`, plus `VOID`. Overdue is detected from due date on unpaid sent invoices.
- **Payments** — record full or partial payments with date, method, reference and notes; status/balance update transactionally; receipts emailed via Resend.
- **Reminders** — automatic email + in-app reminders before due (`7/3/1` days by default), on due date, and after due (`1/7/14` days by default); configurable globally and per plan for pre-due days. Manual "Send Reminder" available on invoice detail.
- **Tracking UI** — `/billing` dashboard with outstanding, overdue, collected this month, recurring MRR, receivables ageing buckets (current, 1–30, 31–60, 60+), upcoming invoices and active plans; `/billing/invoices` with search/status/client filters; invoice detail with payment history, email delivery log, linked plan, client-view link and edit-draft modal.
- **Public client view** — `/invoice/[token]` shows only that invoice (no login) with print/PDF; opening marks `viewedAt`. Public payload is limited to fields printed on the invoice.

### Notifications & Resend
- **In-app notifications** with deep links (`actionUrl`) for leads, proposals, follow-ups, plans and invoices. Triggers include: new lead assigned, lead reassigned, lead status changed by someone else, follow-up scheduled/due/overdue, inbound client message, meeting analysis ready, proposal created/status changed, plan activated/paused/cancelled/completed, invoice created/issued/due soon/due today/overdue, payment received, milestone completed/approved/overdue, and user role changed.
- **Email via Resend** (`src/server/email.ts`) with every attempt logged in `EmailLog` (`SENT | FAILED | SKIPPED`, provider message id, error, idempotency key). Templates: invoice issued, payment reminder, overdue reminder, payment receipt, user welcome email.
- Without `RESEND_API_KEY`, emails are logged as `SKIPPED` and in-app notifications still work. Set `EMAIL_FROM` to a verified Resend sender/domain and `APP_URL` for the public invoice links.
- Invoice and plan reminder days are configured at **Settings → Invoice Settings** and per plan.

### Scheduling with node-cron
- `src/instrumentation.ts` starts a single in-process **node-cron** task when the Next.js Node.js server boots (also on `next start` / `next dev`). Schedule comes from `BILLING_CRON_SCHEDULE` (default `0 8 * * *`, 5-field cron) and `BILLING_CRON_TIMEZONE` (default `UTC`).
- Each sweep:
  1. Generates due recurring invoices.
  2. Issues `SCHEDULED` invoices whose issue date has arrived, updates `sentAt` and emails the client.
  3. Marks unpaid `SENT` invoices past due as `OVERDUE` and notifies stakeholders.
  4. Sends due-soon / due-today / overdue reminder emails and in-app notifications (idempotent per reminder bucket via `EmailLog.idempotencyKey`).
  5. Sends follow-up due-today alerts, marks past follow-ups `OVERDUE`, and flags overdue milestones.
- Manual trigger: **Billing Overview → Run Billing Sweep** (ADMIN/FINANCE) or `POST /api/cron/billing` with `Authorization: Bearer <CRON_SECRET>`.
- **Node-cron requires a long-running Node process.** On serverless platforms that freeze processes between requests, disable it (`DISABLE_BILLING_CRON=true`) and call the cron endpoint from an external scheduler (e.g. Vercel Cron, GitHub Actions, cron-job.org, QStash). `GET`/`POST /api/cron/billing` accepts `Authorization: Bearer <CRON_SECRET>` or `x-cron-secret`; admin/finance sessions can also call it.

## Prerequisites

- Node.js 20.9+ (tested on Node 22)
- A **MongoDB Atlas** cluster (Atlas clusters are replica sets, which Prisma needs for multi-document transactions).
- In Atlas: create a database user, allow your IP under **Network Access**, and copy the connection string from **Connect → Drivers**. Include a database name such as `dealforgecrm`.
- Optional: a Resend account with a verified sending domain for live emails.

## Setup

1. Clone the repository and install dependencies:

```bash
git clone https://github.com/CiphersLab/DealForge-CRM.git
cd DealForge-CRM
npm install
```

2. Create `.env` from `.env.example` and set at least `DATABASE_URL`, `AUTH_SECRET`, and (for email) `RESEND_API_KEY` / `EMAIL_FROM`:

```env
DATABASE_URL="mongodb+srv://USERNAME:PASSWORD@CLUSTER.mongodb.net/dealforgecrm?retryWrites=true&w=majority"
AUTH_SECRET="generate-with-openssl-rand-base64-32"
AUTH_TRUST_HOST="true"
NEXTAUTH_URL="http://localhost:3000"
APP_URL="http://localhost:3000"

RESEND_API_KEY="re_..."
EMAIL_FROM="DealForge CRM <billing@yourdomain.com>"

CRON_SECRET="generate-a-random-secret"
BILLING_CRON_SCHEDULE="0 8 * * *"
BILLING_CRON_TIMEZONE="UTC"
DISABLE_BILLING_CRON="false"
```

3. Push the schema to Atlas, seed demo data, and start the dev server:

```bash
npm run db:push         # create collections and indexes in Atlas
npm run db:seed         # seed demo data (incl. sample billing plans/invoices)
npm run dev             # http://localhost:3000
```

> Make sure the database name is present in the Atlas URL (between the host `/` and `?`). Without it, Prisma would write into the `test` database.

Production build:

```bash
npm run build
npm start
```

### Deploying under a sub-path

Set `NEXT_PUBLIC_BASE_PATH` (for example `/dealforge-crm`) **before** `npm run build`; Next.js inlines the base path into the client bundle. Also point `NEXTAUTH_URL` at the public auth handler and set `APP_URL` to the app's public URL:

```env
NEXT_PUBLIC_BASE_PATH="/dealforge-crm"
NEXTAUTH_URL="https://example.com/dealforge-crm/api/auth"
APP_URL="https://example.com/dealforge-crm"
```

The reverse proxy must forward the `/dealforge-crm` prefix unchanged (do not strip it). Raw client `fetch` calls, auth redirects, and public invoice links use the shared `withBasePath` helper in `src/lib/base-path.ts`.

### Environment variables

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | MongoDB Atlas connection string including the database name |
| `AUTH_SECRET` | NextAuth secret (`openssl rand -base64 32`) |
| `AUTH_TRUST_HOST` | `true` when self-hosting |
| `NEXTAUTH_URL` / `APP_URL` | Public app URL used for auth callbacks and public invoice links |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | Optional Google Gemini key/model. Without a key, AI uses deterministic fallbacks |
| `RESEND_API_KEY` | Optional Resend API key. Without it, emails are logged as SKIPPED |
| `EMAIL_FROM` | Verified Resend sender, e.g. `DealForge CRM <billing@yourdomain.com>` (defaults to Resend's onboarding sender for testing) |
| `CRON_SECRET` | Bearer secret for `/api/cron/billing` when triggered by an external scheduler |
| `BILLING_CRON_SCHEDULE` | node-cron expression (default `0 8 * * *`) |
| `BILLING_CRON_TIMEZONE` | Timezone for the cron schedule (default `UTC`) |
| `DISABLE_BILLING_CRON` | Set `true` to disable the in-process scheduler (e.g. serverless/external cron) |
| `NEXT_PUBLIC_DEMO_MODE` | `true` shows one-click demo personas and pre-fills the demo login on `/login`; set `false` for real deployments |

### Demo accounts

All seeded users share the password `password123`. The login page's one-click personas show the first three; use the email/password form for the others.

| Name | Email | Role |
| --- | --- | --- |
| Sarah Jenkins | `sarah.j@dealforgecrm.io` | ADMIN |
| Ahmed Khan | `ahmed.k@dealforgecrm.io` | SALES |
| Elena Rostova | `elena.r@dealforgecrm.io` | SALES |
| David Miller | `david.m@dealforgecrm.io` | SALES |
| Priya Sharma | `priya.s@dealforgecrm.io` | SALES |
| Carlos Mendez | `carlos.m@dealforgecrm.io` | SALES |
| Marcus Chen | `marcus.chen@dealforgecrm.io` | MANAGER |
| Grace Okafor | `grace.finance@dealforgecrm.io` | FINANCE |
| Liam Park | `liam.viewer@dealforgecrm.io` | VIEWER |

Seed data includes sample billing: a monthly retainer (one paid invoice + one sent invoice), an overdue milestone invoice, and a milestone plan with approved/in-progress/pending milestones. All users receive `password123` on creation; replace this flow before production use. Password hashes live on `User.passwordHash` and are never returned by the API.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Next.js dev server (also starts the node-cron scheduler) |
| `npm run build` | Generate Prisma client and build Next.js |
| `npm start` | Start production server (also starts the node-cron scheduler) |
| `npm run lint` | Generate route types and type-check with `tsc --noEmit` |
| `npm run db:push` | Sync Prisma schema to MongoDB |
| `npm run db:seed` | Wipe and re-seed the database including sample billing data |
| `npm run db:reset` | Force-reset schema then seed |

To reset demo data from the command line, run `npm run db:seed` (wipes and re-seeds users, leads, billing, invoices, emails and settings back to seed defaults).

## Project structure

```
prisma/
  schema.prisma            # MongoDB models, enums, indexes (CRM, RBAC, billing, invoices, email logs)
  seed.ts                  # CLI seed entry
src/
  app/
    (app)/                 # Authenticated shell + pages (dashboard, leads, billing, settings, ...)
    invoice/[token]/       # Public read-only invoice view
    login/                 # Credentials login page
    data/                  # Import & Export page
    api/                   # Route handlers (auth, bootstrap, leads, billing, invoices, brands, developers, import/export, cron, AI, ...)
  auth.ts                  # NextAuth configuration (Credentials + JWT)
  instrumentation.ts       # node-cron scheduler bootstrap
  components/
    billing/               # Billing overview, plans, plan detail, invoices, invoice detail, settings, PDF-facing UI
    data/                  # CSV/Excel import/export UI
    layout/...             # Permission-aware Sidebar, Header, AppShell, NotificationDrawer, Breadcrumbs
    settings/...           # Users, stages, channels/sources, brands, developers, countries, AI, invoice, audit, general
    ...
  context/CRMContext.tsx   # API-backed client data layer, permissions helper `can()`, billing methods
  data/seed-data.ts        # Demo data: users, brands, developers, dynamic stages, channels/sources, CRM records
  lib/
    permissions.ts         # Role → permission matrix (shared client/server)
    stage-keys.ts          # Shared automation role definitions
    brand.ts               # Brand-aware invoice identity helpers
    prisma.ts, ids.ts
  server/
    authz.ts, page-auth.ts # Session DB checks, permission guards, lead access scopes
    audit.ts               # Audit, activity, notifications, atomic counters, date helpers
    snapshot.ts            # Role-scoped `/api/bootstrap` snapshot
    leads.ts, activities.ts, commercial.ts, admin.ts
    billing.ts             # Plans, milestones, invoices, payments, public view, sweep engine, brand-aware numbering
    importExport.ts        # Excel/CSV import/export, templates and validation
    stages.ts              # Dynamic stage automation lookups
    email.ts               # Resend email service, templates, EmailLog
    seed.ts                # Seed + full CLI reset logic (npm run db:seed)
    ai.ts                  # Server-side Gemini features
  services/                # Client-side AI orchestration, simulated audio, proposal/invoice PDF, notifications
  types/                   # Shared domain types + next-auth augmentation
```

## API overview

- **Auth/context**: `GET|POST /api/auth/[...nextauth]`, `GET /api/bootstrap` (role-scoped), `GET /api/health`
- **Leads**: `POST /api/leads`, `PATCH|DELETE /api/leads/[id]`, `POST /api/leads/[id]/assign|status|archive|messages`, `POST /api/leads/bulk-assign|bulk-status`, `PATCH /api/clients/[id]`
- **Activities**: `POST /api/follow-ups`, `PATCH /api/follow-ups/[id]` (`complete`/`reschedule`), `POST /api/meetings` (upsert)
- **Commercial**: `POST /api/packages`, `PATCH|DELETE /api/packages/[id]`, `POST /api/proposals`, `PATCH /api/proposals/[id]/status`
- **Billing**: `POST /api/billing-plans`, `PATCH /api/billing-plans/[id]` (`activate|pause|resume|cancel|complete`), `PATCH /api/milestones/[id]` (`start|complete|approve|reopen|invoice`)
- **Invoices**: `POST /api/invoices` (manual or `{ fromProposalId }`), `PATCH /api/invoices/[id]` (draft only), `POST /api/invoices/[id]/send|void|payments`, `PATCH /api/invoice-settings`
- **Users & master data**: `POST /api/users`, `PATCH /api/users/[id]`, `PATCH /api/users/[id]/status`, `POST|PATCH|DELETE /api/master/[resource]/[[...id]]` (`services`, `channel-sources`, `lead-statuses`, `countries`), `PATCH /api/ai-settings`
- **Brands & developers**: `POST /api/brands`, `PATCH|DELETE /api/brands/[id]`, `POST /api/developers`, `PATCH|DELETE /api/developers/[id]`
- **Import/export**: `GET /api/export/[entity]?format=csv|xlsx` (`leads`, `clients`, `invoices`), `POST /api/import/[entity]` (`leads`, `clients`), `GET /api/import/template/[entity]?format=csv|xlsx`
- **Notifications & cron**: `PATCH /api/notifications` (read all), `PATCH /api/notifications/[id]`, `GET|POST /api/cron/billing` (CRON_SECRET or admin/finance session)
- **AI**: `POST /api/ai/[action]` — `reply`, `summarize`, `chat`, `analyze-meeting`, `suggest-followup`, `proposal`

## Before production

- Set `NEXT_PUBLIC_DEMO_MODE=false`, rotate the seeded passwords, and create real accounts with the right roles.
- Add an invitation/password-set flow (welcome emails currently include a shared default password).
- Set a strong `AUTH_SECRET` and `CRON_SECRET`; use Atlas with authentication enabled and a verified Resend sending domain.
- Run the Node.js server as a long-lived process if using node-cron; otherwise disable it and schedule `/api/cron/billing` externally.
- Review invoice reminder schedules and bank/payment instructions under **Settings → Invoice Settings**.

## Contributing

Contributions are welcome! Open an issue to discuss ideas or bugs, fork the repository, create a feature branch, and submit a pull request.

## License

Licensed under the [Apache License 2.0](LICENSE).
