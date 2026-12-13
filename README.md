# KnT Resort Reservation System

Resort reservation system built on Next.js, Supabase Auth, Tailwind, and a
Vercel-friendly deployment setup.

## What The App Does

- public landing page and room list
- guest sign-up and login
- booking form with date, guest count, and room-type availability checks
- guest dashboard with reservation history and self-service cancellation
- admin dashboard, reservation status controls, and an operations report
- Supabase row-level security for `customer` and `admin` roles

## Roles

- `customer`: books rooms and manages own reservations
- `admin`: confirms requests, checks guests in, completes stays, reads reports

No third role is required in v1. Add `staff` later only if you need limited
back-desk access.

## Reservation Model

- inventory is based on `room_types` with a `quantity` per type
- a reservation overlaps a date range when `check_in < requested_check_out` and
  `check_out > requested_check_in`
- pending, confirmed, and checked-in reservations hold inventory
- payment is a placeholder (`pay-at-resort`); no gateway is connected

Status flow: `pending -> confirmed -> checked_in -> completed`, and
`pending`/`confirmed -> cancelled`.

## BI In Scope

- dashboards and KPI scorecards
- occupancy, ADR, and revenue reports
- a six-month booking roll-up
- revenue by room type

## BI Deferred

- enterprise data warehouse, data marts
- OLAP cubes, snowflake and galaxy schemas
- data mining, machine learning, big data
- self-service BI

See `bi-scope.md` for the full list of kept and crossed-out concepts.

## Important Files

- `app/page.tsx`: public landing page
- `app/rooms/page.tsx`: public room list
- `app/reserve/page.tsx`: booking form page
- `app/actions/reservations.ts`: server actions for booking, status changes,
  and cancellation
- `app/protected/page.tsx`: role-based dashboard
- `app/protected/reservations/page.tsx`: admin reservation queue
- `app/protected/reports/page.tsx`: admin KPIs and reports
- `components/reservation-form.tsx`: booking form
- `lib/resort.ts`: reservation types, status flow, formatting helpers
- `supabase-schema.sql`: schema, policies, seed room types, and profile emails
- `lib/email.ts`: Resend sender and email templates
- `bi-scope.md`: kept vs crossed-out BI concepts

## Local Setup

1. Create `.env.local` from `.env.example`
2. Add:

```env
NEXT_PUBLIC_SUPABASE_URL=your-project-url
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
```

3. In Supabase, run `supabase-schema.sql` in the SQL editor
4. Start the app:

```bash
npm install
npm run dev
```

## Reservation Emails (Optional)

The app sends a confirmation email when a guest books and a notice when an
admin confirms, checks in, completes, or cancels a stay. It uses
[Resend](https://resend.com) through a plain REST call, so there is no extra
package.

1. Create a Resend account and an API key.
2. Add both values to `.env.local`:

```env
RESEND_API_KEY=re_your_key
RESERVATION_FROM_EMAIL=KnT Resort <onboarding@resend.dev>
```

3. For real guests, verify your domain in Resend and use an address on that
domain in `RESERVATION_FROM_EMAIL`.

Without `RESEND_API_KEY`, the booking still works and the email is skipped.

## Admin Setup

New sign-ups are created as `customer`. To create an admin, sign up once, then
run this in the Supabase SQL editor with your email:

```sql
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'you@example.com');
```

## Deploy

Push to GitHub, import the repo in Vercel, and add both `NEXT_PUBLIC_*`
variables in the Vercel project settings.

## Agent Skills

These skills were installed for this project:

- `grill-me-cursor`: batched plan stress-testing
- `frontend-design`: visual direction and UI quality
- `supabase`: Postgres, auth, and RLS guidance

They are account skills, so they apply to every chat with this account. Ask for
"grill me" to use the first one.
