# Patient management app: build spec

A take-home project. Providers enter and view patient information through a web app with a frontend, a backend API, and a database. Reviewers grade UI/UX and code quality, and will ask about decisions and assumptions. Authentication is explicitly out of scope (confirmed with the reviewer).

Use fictional data only.

## 1. Scope

### In scope

- List patients with server-side search, status filter, sorting, and pagination
- Create a patient (side sheet over the list)
- View and edit a patient (full page)
- Soft delete a patient, with confirmation
- Optimistic locking on edits, with a visible conflict state
- Status history, recorded on every status change and shown as a timeline
- Seed script with fictional patients
- API tests
- Local setup with Docker Compose, plus a hosted demo

### Out of scope

- Authentication, users, roles, organizations
- End-to-end browser tests
- Multiple addresses per patient, non-US addresses
- Address autocomplete, audit logging of reads, field-level merge on conflict

### Assumptions (repeat these in the README)

- Single practice; every provider can see and edit every patient
- One address per patient, US only
- Any status transition is allowed; history is recorded
- Patients are soft deleted, never hard deleted
- Two patients may share a name and date of birth, so there is no uniqueness constraint on them

## 2. Stack

Use the current stable release of each; check the official docs for setup rather than relying on memory.

| Layer | Choice |
|---|---|
| Framework | Next.js (App Router), TypeScript, strict mode |
| UI | shadcn/ui with Tailwind |
| Forms | react-hook-form with the zod resolver |
| Data fetching | TanStack Query |
| API | Next.js route handlers under `/api` |
| Validation | zod, one schema shared by client and server |
| Database access | Drizzle ORM with drizzle-kit migrations |
| Database | Postgres (Docker Compose locally, Neon for the hosted demo) |
| Tests | Vitest |
| Hosting | Vercel |

Rule: the frontend reaches data only through `fetch` calls to `/api/*`. No server actions and no database access from server components. The brief requires a frontend that talks to a backend via APIs.

## 3. Project structure

```
src/
  app/
    page.tsx                      redirects to /patients
    patients/page.tsx             list screen (includes the add sheet)
    patients/[id]/page.tsx        edit screen
    api/patients/route.ts         GET (list), POST (create)
    api/patients/[id]/route.ts    GET, PATCH, DELETE
  components/
    ui/                           shadcn components
    patients/                     patient-table, patient-form-fields, add-patient-sheet,
                                  status-indicator, status-segmented, status-timeline,
                                  conflict-banner, delete-patient-dialog
  db/
    schema.ts                     Drizzle schema
    index.ts                      client
    seed.ts
  lib/
    patient-schema.ts             shared zod schemas and types
    patients-repo.ts              all SQL lives here
    api-client.ts                 typed fetch wrappers used by TanStack Query
    us-states.ts
    format.ts                     date and age helpers
drizzle/                          generated migrations
tests/api/                        Vitest API tests
docker-compose.yml
.env.example
README.md
```

Route handlers stay thin: parse and validate, call the repository, map the result to a response.

## 4. Data model

```sql
create type patient_status as enum ('inquiry', 'onboarding', 'active', 'churned');

create table patients (
  id             uuid primary key default gen_random_uuid(),
  first_name     text not null check (length(trim(first_name)) > 0),
  middle_name    text,
  last_name      text not null check (length(trim(last_name)) > 0),
  date_of_birth  date not null check (date_of_birth <= current_date),
  status         patient_status not null default 'inquiry',
  address_line1  text not null,
  address_line2  text,
  city           text not null,
  state          char(2) not null,
  zip_code       text not null check (zip_code ~ '^\d{5}(-\d{4})?$'),
  version        integer not null default 1,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  deleted_at     timestamptz
);

create index patients_name_idx   on patients (last_name, first_name) where deleted_at is null;
create index patients_status_idx on patients (status)                where deleted_at is null;

create table patient_status_events (
  id           uuid primary key default gen_random_uuid(),
  patient_id   uuid not null references patients(id),
  from_status  patient_status,              -- null on creation
  to_status    patient_status not null,
  changed_at   timestamptz not null default now()
);

create index patient_status_events_patient_idx
  on patient_status_events (patient_id, changed_at desc);
```

Express this in Drizzle and generate the migration. Notes:

- **Date of birth** is a pure date. Configure the Drizzle column in string mode and carry it as a `YYYY-MM-DD` string through the API and the form. Never convert it to a JS `Date` for storage or transport, or it can shift by a day across timezones. Age is derived in `format.ts`, never stored.
- **ZIP code** is text so leading zeros survive.
- **Empty optional fields** (`middle_name`, `address_line2`) are stored as null, not empty strings.
- **Names** are trimmed; no character restrictions beyond non-empty and a 100-character limit.

## 5. Validation (`lib/patient-schema.ts`)

One zod schema, `patientInputSchema`, used by the form resolver and by the route handlers.

| Field | Rule | Message |
|---|---|---|
| first_name | trimmed, 1 to 100 chars | First name is required |
| middle_name | optional, up to 100 chars; empty becomes null | |
| last_name | trimmed, 1 to 100 chars | Last name is required |
| date_of_birth | `YYYY-MM-DD`, a real calendar date, not in the future, not before 1900-01-01 | Enter a valid date of birth |
| status | one of the four enum values | |
| address_line1 | trimmed, 1 to 200 chars | Address is required |
| address_line2 | optional, up to 200 chars; empty becomes null | |
| city | trimmed, 1 to 100 chars | City is required |
| state | one of the 50 states or DC, two-letter code | Select a state |
| zip_code | `12345` or `12345-6789` | Enter a 5-digit ZIP code |

`patientUpdateSchema` is `patientInputSchema.partial()` plus a required integer `version`.

## 6. API

All responses are JSON. Field names are snake_case.

### Patient object

```json
{
  "id": "uuid",
  "first_name": "Maya", "middle_name": "Rose", "last_name": "Okafor",
  "date_of_birth": "1988-03-14",
  "status": "active",
  "address_line1": "418 Alder Street", "address_line2": "Apt 3B",
  "city": "Portland", "state": "OR", "zip_code": "97205",
  "version": 3,
  "created_at": "2026-11-04T15:02:11Z",
  "updated_at": "2026-12-02T19:14:40Z"
}
```

### `GET /api/patients`

| Param | Values | Default |
|---|---|---|
| `q` | search text; case-insensitive match on first name, last name, or "first last" | none |
| `status` | one enum value | all |
| `sort` | `name`, `date_of_birth`, `updated_at` | `name` |
| `order` | `asc`, `desc` | `asc` |
| `page` | 1-based | 1 |
| `page_size` | 10, 20, 50 | 10 |

`name` sorts by last name, then first name. Always add `id` as a final tiebreaker so pages are stable.

```json
{
  "data": [ /* patients */ ],
  "page": 1, "page_size": 10, "total": 42,
  "status_counts": { "all": 42, "inquiry": 9, "onboarding": 6, "active": 22, "churned": 5 }
}
```

`status_counts` respects `q` but ignores `status`, so the tabs show how many matches each status has. Invalid params return 400.

### `POST /api/patients`

Body: `patientInputSchema`. In one transaction, insert the patient and a status event with `from_status` null. Returns 201 with the patient.

### `GET /api/patients/:id`

Returns the patient plus `status_history`, newest first:

```json
{ "...patient fields": "...", "status_history": [
  { "id": "uuid", "from_status": "onboarding", "to_status": "active", "changed_at": "..." }
] }
```

### `PATCH /api/patients/:id`

Body: any subset of patient fields plus the `version` the client loaded.

In one transaction:

1. `update patients set ..., version = version + 1, updated_at = now() where id = $id and version = $version and deleted_at is null returning *`
2. If a row came back and the status changed, insert a status event.
3. If no row came back, check whether the patient exists (and is not deleted): missing means 404, otherwise 409.

To know whether the status changed, read the current row first inside the same transaction, or compare in SQL. Either is fine as long as the event and the update commit together.

Responses: 200 with the updated patient (including `status_history`); 409 with the latest patient.

### `DELETE /api/patients/:id`

Sets `deleted_at`. Returns 204. A second delete returns 404. Deleted patients disappear from every other endpoint.

### Errors

```json
{ "error": "validation", "fields": { "zip_code": "Enter a 5-digit ZIP code" } }   // 400
{ "error": "not_found" }                                                           // 404
{ "error": "conflict", "current": { /* latest patient with status_history */ } }   // 409
{ "error": "internal" }                                                            // 500
```

A malformed UUID in the path returns 404, not 500. Never return stack traces or log patient field values.

## 7. UI

### Visual style

- Neutral shadcn look: Inter, white cards on a very light grey page, near-black primary buttons, 8px control radius, 12px card radius
- Colour is reserved for errors and destructive actions (one red). No coloured status badges.
- All interactive targets at least 44px tall; visible focus rings; every input has a label; icon-only buttons have an `aria-label`
- Works down to phone width: toolbars wrap, the table scrolls horizontally inside its card, the edit screen's side panel stacks under the form

### Status indicator

Status is shown as a 12px monochrome marker plus plain text, never a coloured pill:

| Status | Marker |
|---|---|
| Inquiry | empty ring |
| Onboarding | ring, right half filled |
| Active | solid circle |
| Churned | dashed grey ring, label in muted grey |

Build one `StatusIndicator` component (inline SVG) and use it in the table, the edit header, and the timeline.

### Screen 1: patient list (`/patients`)

Top to bottom:

1. **App bar:** product name on the left.
2. **Heading row:** "Patients", a subtitle with the total count, and an "Add patient" primary button on the right.
3. **Status tabs:** underline tabs for All, Inquiry, Onboarding, Active, Churned, each with a count from `status_counts`.
4. **Search:** a text input with a search icon and a `/` keyboard hint; pressing `/` focuses it. Debounce 300ms.
5. **Table** (shadcn Table) inside a bordered card:

   | Column | Content |
   |---|---|
   | Name | initials avatar, then "First M. Last" as a link to the edit screen. Sortable. |
   | Date of birth | "Mar 14, 1988 · 38" (age in muted text). Sortable. |
   | Status | `StatusIndicator` |
   | Address | "City, ST ZIP" |
   | Updated | short date. Sortable. |
   | Actions | three-dot menu (DropdownMenu): Edit, Delete |

   The active sort column shows an arrow; clicking a sortable header toggles direction.
6. **Footer:** rows-per-page select (10, 20, 50), "1 to 10 of 42", previous and next buttons.

Behaviour:

- Search, status, sort, order, page, and page size live in the URL query string, so the view survives refresh and can be shared. Changing search, status, or page size resets to page 1.
- Use TanStack Query with the previous page kept visible while the next one loads.
- **Loading:** skeleton rows on first load.
- **Empty, no patients at all:** a short message and an "Add patient" button.
- **Empty, no matches:** "No patients match" with a "Clear filters" button.
- **Error:** an inline message with a "Try again" button.

### Add patient sheet

Opened from "Add patient" as a right-side Sheet over the list.

- Header: "Add patient", a note that fields are required unless marked optional, and a close button
- Fields in order: first name and middle name (two columns), last name, date of birth, status, address line 1, address line 2, then city, state, ZIP (three columns)
- Status is a four-option segmented control (Inquiry, Onboarding, Active, Churned), defaulting to Inquiry, with helper text "New patients start as Inquiry"
- State is a Select of all states plus DC
- Validation runs on blur and on submit. Invalid fields get a red border and a message underneath, linked with `aria-describedby`. On a failed submit, focus the first invalid field and show "N fields need attention" in the footer.
- Footer: Cancel and "Add patient". Disable the submit button while the request is in flight.
- On success: close the sheet, show a toast ("Patient added"), and invalidate the list query.
- If the server returns 400 with `fields`, map those messages onto the form.
- Closing with unsaved input asks for confirmation.

### Screen 2: edit patient (`/patients/[id]`)

1. **Breadcrumb:** Patients / Patient name.
2. **Header:** large initials avatar, full name, saved status (`StatusIndicator`) and "Born Mar 14, 1988, age 38"; a "Delete patient" outline button in red text on the right.
3. **Conflict banner** (only after a 409): see below.
4. **Two columns** (stacking on narrow screens):
   - **Form card:** sections Name, Details (date of birth, status segmented control), Address. Same fields, validation, and shared field components as the add sheet. When the status differs from the saved one, show "Changed from Active, not yet saved" under the control. Footer shows "N unsaved changes" on the left, Cancel and "Save changes" on the right. Save is disabled until something changes.
   - **Status history card:** a vertical timeline, newest first, each entry showing the marker, status name, date, and how long that stage lasted ("14 days", or "current" for the latest). Below it: "Record created ..., last saved ...".

Behaviour:

- **Save:** PATCH only the changed fields plus `version`. On success show a toast ("Changes saved"), update the cached patient and timeline, and reset the form's dirty state.
- **Not found:** a friendly "Patient not found" page with a link back to the list.
- **Loading:** skeleton for the header and form.
- **Leaving with unsaved changes** asks for confirmation.

### Conflict handling in the UI

On a 409 from PATCH:

- Keep everything the user typed. Do not reset or overwrite the form.
- Show a banner above the form: "This patient was updated since you opened it", with the time of the other save taken from `current.updated_at`, and "Your edits are still in the form and nothing was overwritten."
- The banner has one button, "Load latest version". It replaces the form values and version with `current`, discards the user's edits after a confirmation, and hides the banner.
- Saving again without loading the latest keeps returning 409.

The README should tell reviewers how to see this: open the same patient in two tabs, save in one, then save in the other.

### Delete

"Delete patient" (edit header) and "Delete" (row menu) open an AlertDialog: "Delete Maya R. Okafor? This removes the patient from the list." Confirming calls DELETE, shows a toast ("Patient deleted"), and returns to the list.

## 8. Seed data

`npm run db:seed` inserts about 40 fictional patients with a realistic spread:

- Statuses in roughly these proportions: 9 inquiry, 6 onboarding, 22 active, 5 churned
- Varied ages, states, and name shapes: no middle name, hyphenated and apostrophe names, accented characters, a ZIP with a leading zero, a ZIP+4
- Each patient gets a plausible status history ending at its current status, with dated events

The script is idempotent: it clears both tables first.

## 9. Tests (`tests/api`)

Vitest, calling the route handlers against a real Postgres test database (a second database in the same Docker container). Truncate tables between tests.

Required cases:

- Create returns 201, and writes an initial status event
- Create with a missing last name, a future date of birth, and a bad ZIP returns 400 with a message per field
- List: search matches first name, last name, and "first last"; status filter; sort and order; pagination totals; `status_counts` ignores the status filter
- Get returns status history newest first; an unknown or malformed id returns 404
- Update with the current version returns 200 and increments the version
- Update with a stale version returns 409 with the current patient, and changes nothing
- Updating status writes exactly one event; updating other fields writes none
- Delete returns 204, the patient disappears from list and get, and a second delete returns 404
- Date of birth round-trips unchanged as `YYYY-MM-DD`

Also add unit tests for the zod schema and the age helper (including a birthday that falls later this year).

## 10. Running and deployment

### Local

```
cp .env.example .env
docker compose up -d
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

Scripts: `dev`, `build`, `lint`, `typecheck`, `test`, `db:generate`, `db:migrate`, `db:seed`.

`DATABASE_URL` is the only required environment variable. Use a Postgres driver that works both with local Docker Postgres and with Neon over a pooled connection string.

### Hosted demo

- Deploy to Vercel with a Neon Postgres database; run migrations and the seed against it
- The demo has no auth, so anyone with the link can edit the fictional data. Say so in the README, and keep the seed script handy to reset it.

## 11. README

- What it is, a screenshot of each screen, and the demo link
- Setup steps and scripts
- A small architecture diagram: browser (React, react-hook-form, TanStack Query) to Next.js route handlers (zod, Drizzle) to Postgres, with "JSON over HTTP" and "SQL" on the arrows
- Assumptions (section 1)
- Decisions and why: date of birth as a pure date; optimistic locking over last-write-wins or pessimistic locks; soft delete; structured US address; status history table; shared zod schema; server-side list operations; route handlers instead of server actions; monochrome status markers
- How to trigger the conflict state
- With more time: authentication with practice-level scoping (`organization_id` on patients, attribution columns), audit logging, end-to-end tests, field-level conflict diff, address autocomplete, idempotency keys on create

## 12. Build order

Commit after each step with a clear message; reviewers may read the history.

1. Scaffold: Next.js, Tailwind, shadcn, lint and typecheck scripts, Docker Compose, env handling
2. Drizzle schema, migration, seed
3. Shared zod schema, repository, and all five API endpoints, with tests
4. List screen: table, tabs, search, sort, pagination, URL state, loading/empty/error states
5. Add patient sheet with validation
6. Edit screen: form, save, status history timeline
7. Conflict banner and flow
8. Delete with confirmation, toasts
9. Responsive and accessibility pass (keyboard through every flow, focus management in the sheet and dialogs)
10. README, deploy, final check of the acceptance list

If time runs short, steps 1 to 6 are the core. Steps 7 and 8 can be cut down but should not be half-built: remove the UI for anything unfinished.

## 13. Acceptance checklist

- [ ] `npm run lint`, `npm run typecheck`, and `npm test` pass
- [ ] Fresh clone to running app using only the README steps
- [ ] A patient can be created, found by search, filtered by status, edited, and deleted
- [ ] Refreshing the list keeps search, filter, sort, and page
- [ ] Invalid input is blocked in the form and rejected by the API with the same messages
- [ ] A date of birth entered as March 14 is stored and shown as March 14 in any timezone
- [ ] Two tabs editing the same patient produce the conflict banner, and no edit is silently lost
- [ ] Changing status adds a timeline entry; other edits do not
- [ ] No coloured status pills anywhere; status uses the monochrome markers
- [ ] Every flow works with the keyboard alone, and at phone width
- [ ] No `any` types, no unused code, no commented-out blocks, no console logging of patient data
