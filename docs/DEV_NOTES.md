# GreenCross CPD Library – developer notes

Next.js 15 (App Router) + React 19 + TypeScript + Prisma. Demo database: SQLite file `prisma/dev.db`
(switch `provider` to `postgresql` for staging/live). No WordPress code is used or copied.

## Run

```
npm install
npm run setup        # prisma generate + create tables + load sample data
npm run dev          # http://localhost:3000
npm test             # CE rule tests
```

Sample data can be loaded again at any time with `npm run db:reset` (or the DEMO button › Reset demo data).
All demo users use the password `demo123`.

## Folders

| Path | What it holds |
|---|---|
| `prisma/schema.prisma` | All tables (section 7 of the technical document) |
| `prisma/seed.ts` | Sample data: 2–3 records for every part |
| `src/lib/` | Server modules. Screens call these; they never put business rules in pages. |
| `src/app/(site)/` | Website pages with header and footer |
| `src/app/(auth)/` | Login, sign-up, password pages (header, no footer) |
| `src/app/admin/` | Admin panel (own layout, `/admin`) |
| `src/app/api/` | JSON API used by the browser, the admin panel and other systems |
| `src/app/wp-json/` | Partner API for Let's Talk Vet / CRM, same addresses as the old site |
| `src/components/` | Shared React components |
| `storage/files` | Private lecture notes; `storage/uploads` private external CE certificates |
| `tests/` | Rule tests (`node:test` via tsx) |

## Server modules (`src/lib`)

- `db.ts` – Prisma client.
- `auth.ts` – sessions in the database (cookie `gx_session`, only a hash is stored). `getCurrentUser()` (cached per request),
  `requireUser(returnTo)` and `requireAdmin(area)` for pages; `login`, `logout`, `startSession`, `createToken`/`useToken` (reset and one-time login links).
- `permissions.ts` – the role matrix from section 9: `level(role, area)`, `canView`, `canEdit`, `canAssignRole`.
  Roles: `weq_admin`, `vet_admin`, `gx_admin`, `subscriber`. A practice leader is a subscriber with `PracticeMember.isLeader`.
  Areas: users, practices, courses, webinars, external, rules, reports, pages, connections, audit.
  Levels: full, scoped (GreenCross practices only: `Practice.brand = 'GreenCross'`), view, none.
- `api.ts` – `handler()` wraps a route (turns `ApiError`/Zod errors into JSON), `body(req, zodSchema)`, `ok()`, `fail()`,
  `apiUser()`, `apiAdmin(area, needEdit)`, `paramId()`.
- `ce.ts` – pure CE rules: `pointsFromLength`, `pointsForCourse`, `ceYearOf`, `totals`, `checkExternal`, watch-range maths.
- `catalog.ts` – `listCourses(filter)`, `getCourseBySlug`, `getCourseById`, `getItemBySlug`, `getQuizBySlug`; `CourseVM` view model.
- `learning.ts` – `courseState(userId, course)`, `statusMap`, `heartbeat` (video ranges), `readBeat` (reading timer),
  `startAttempt`/`submitAttempt`, `recompute` (completion → award → certificate → badges, safe to run twice),
  `addAward`, `issueCertificate`, `checkBadges`.
- `webinars.ts` – `webinarStatus`, `listWebinars`, `recordAttendance`, `syncBigMarker` (sample data), card view models.
- `external.ts` – external CE: `saveUpload` (type checked by content, 5 MB), `addExternal`, `approveExternal`, `rejectExternal`, `previewCsv`.
- `reports.ts` – `userDashboard(userId, year)`, `practiceStaff(practiceId)`, `ceReport(filter)`. Reports read `CeAward` directly.
- `search.ts` – `search(q, {types})` with small-typo matching.
- `settings.ts` – switches editable in Admin › Settings (open questions are switches).
- `audit.ts` – `audit(actor, action, entity, id, summary, before, after)`: call on every admin change.
- `email.ts` – `sendEmail(to, template, params)`: saved to `EmailLog` (Brevo later).
- `activity.ts` – `logActivity(userId, type, refType, refId, meta)`.
- `util.ts` – dates in Sydney time, formatting, URLs (`courseUrl`, `itemUrl`, `quizUrl`, `eventUrl`), `csv()`, labels.
- `client.ts` – browser only: `api(path, {body|form|method})`, `toast()`, `openModal()`, `awardToast()`.

## Rules for code

1. The server decides: progress, points and permissions are checked in `src/lib`, never trusted from the browser.
2. Every API route uses `handler()` and checks the user (`apiUser`/`apiAdmin`). Hiding a menu item is never the only protection.
3. Every admin change writes `audit()`. Delete = soft delete (`deletedAt`) where the table has it.
4. Pages are server components that call `src/lib`; only interactive parts are client components (`'use client'`) that call `/api/...`.
5. Styling: `src/app/globals.css` holds the site theme copied from the current site (navy #001939, gold #FEC326, blue #0067C5, Gilmer).
   The admin panel has its own stylesheet `src/app/admin/admin.css`.
6. `params` and `searchParams` are Promises in Next 15: `const { slug } = await params`.
