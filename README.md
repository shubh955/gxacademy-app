# GreenCross CPD Library – Next.js build (Phase 2 demo)

A full rebuild of the GreenCross CPD Library (gxacademy.com.au) in **Next.js + React + TypeScript**, with its own
**backend API**, **database** and **admin panel**. No WordPress code is used, copied or needed.
This demo holds 2–3 sample records for each part.

## Start it (one time)

You need Node.js 20 or newer.

```
cd greencross-app
npm install
npm run setup      # creates the database and loads the sample data
npm run dev        # open http://localhost:3000
```

Next time only `npm run dev` is needed.

**Showing it to the client?** Use `npm run demo` instead of `npm run dev`. It builds the fast production version (about 2 minutes the first time) and every page then opens almost instantly. `npm run dev` compiles each page the first time you open it, so the first click on each page takes 1–2 seconds.

A red “hydration” error in the browser console that mentions `cursor:text`, `data-qb-installed` or `contenteditable` comes from a browser extension (e.g. QuillBot), not from this app. Open the site in an Incognito window or turn the extension off for localhost.

To go back to the starting sample data: `npm run db:reset`.

## Demo accounts (password `demo123` for all)

| Person | Login email | Role | What to show |
|---|---|---|---|
| Dr Sarah Mitchell | sarah.mitchell@demo-vet.com.au | Subscriber (vet) | Learning, quiz, CE points, certificate, external CE |
| Jess Taylor | jess.taylor@demo-vet.com.au | Subscriber (vet nurse) | Learner view for nurses |
| Dr Tom Nguyen | tom.nguyen@demo-vet.com.au | Subscriber + practice leader | Manage Members, staff progress, invoices |
| Priya Shah | priya.shah@demo-greencross.com.au | GreenCross Admin | GX CE Report and admin panel, limited to GreenCross practices |
| Alex Morgan | alex.morgan@demo-vetadmin.com.au | Vet Admin | Full admin: add/edit courses, quizzes, webinars, approve external CE, settings |
| WEQ Support | support@demo-weq.com | WEQ Admin | Users, pages, connections, audit log (content is view-only) |
| Liam Brooks | liam.brooks@demo-vet.com.au | Subscriber | Has an old WordPress password hash: logs in and is upgraded automatically |
| Mia Clarke | mia.clarke@demo-vet.com.au | Pending sign-up | Shown in Admin › Registrations (cannot log in until approved) |

The **DEMO** button (switch user / reset data) is turned off. To bring it back, uncomment it in `src/app/layout.tsx`.

## What is built

**Website (same look and addresses as today):** home (slider, Latest CPD tabs, rows), Connect26 Highlights,
Lecture Library, Procedural Videos, Journal Library, On-Demand Courses, Insights, Vet Purrspectives (with filters kept
in the address), course pages, lesson/topic player, quizzes, journal/blog/podcast/Watched For You pages,
webinars, live courses and event pages (countdown, calendar file, join), search with typo tolerance,
login, sign-up (with approval), forgot/reset password, FAQ, contact, terms, privacy, 404.

**Learner account:** My CE Dashboard (4 tabs, CE years, CSV), Track External CE (upload), certificates
(print / save as PDF), My Profile (details, password, badges), Continue Watching, Assigned To Me.

**Practice leader:** Manage Members (staff, assigned courses, invoices, staff profile, CSV).

**Admin panel (`/admin`):** dashboard, users, registrations, practices, courses with lessons/topics,
categories, speakers, quizzes, webinars and live courses (BigMarker sync, unmatched emails), external CE (approve,
reject, CSV import with preview), CE rules and settings, CE reports, user activity, certificates and badges,
pages/menus/redirects/pop-ups, connections, email log, partner log, audit log. Each role sees only what it may use,
and the server checks it again.

**Backend:** sessions in the database, role permissions, CE rules engine, watch-range tracking (skipping does
not count, impossible progress is refused), reading timers checked by the server, quiz marking on the server,
completion → points → certificate → badges in one step that cannot double-count, audit log, email log,
private file downloads with access checks, and the partner API for Let's Talk Vet / CRM at the same addresses as today
(`/wp-json/crm/v1/*`, `/wp-json/vacademy/v1/*`) – now protected with an API key.

## What is simulated in the demo

| Part | Demo | Real build |
|---|---|---|---|
| Database | SQLite file | PostgreSQL (change one line in `prisma/schema.prisma`) |
| Video | one short sample video | Vimeo player (already supported: set a Vimeo ID on a lesson) |
| Reading timer | 1 minute = 1 second | real time (Admin › Settings › Demo speed = 1) |
| Email | saved to Admin › Email log | Brevo |
| BigMarker | “Sync now” reads sample attendees | BigMarker API with a new key |
| Let's Talk Vet | API endpoints built and logged; “My Account” shows on hold | connect when their API key and test account arrive |
| Certificate PDF | browser “Save as PDF” | PDF made on the server |

## Open questions as switches (Admin › CE rules & settings)

- Must a learner **pass** the quiz to earn CE? (default: yes)
- Does **skipped** video count? (default: no – only watched parts count)
- Approve uploaded external CE **automatically**? (default: no)

## Partner API quick test

```
curl -H "X-API-Key: demo-partner-key-123" "http://localhost:3000/wp-json/crm/v1/user?email=jess.taylor@demo-vet.com.au"
```

Developer notes: `docs/DEV_NOTES.md`. Rule tests: `npm test`.
