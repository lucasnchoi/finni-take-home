# Patient Directory

A small web app for providers to enter and view patient information: name, date of birth, status (Inquiry, Onboarding, Active, Churned), and address. All data is fictional.

Built as a take-home. The brief asked for a frontend that talks to a backend through APIs, with a database behind it, and said the review would focus on UI/UX and code quality. Authentication was confirmed as out of scope.

## What it does

- **List** patients with search, a status filter, sorting, and pagination, all done by the server and all kept in the URL
- **Add** a patient from a side sheet over the list
- **Edit** a patient on a full page, with a timeline of every status change
- **Delete** a patient (soft delete) after a confirmation
- **Protect edits**: if someone else saved the patient while you were editing, your save is rejected, your edits stay in the form, and you choose what to do next

## Screenshots

| | |
|---|---|
| **Patient list**: search, status tabs, sorting, and paging, all kept in the URL | **Add patient**: a side sheet with validation as you go |
| ![Patient list](docs/screenshots/list.png) | ![Add patient sheet](docs/screenshots/add-patient.png) |
| **Edit patient**: the form beside the status history | **Conflict**: someone else saved first, and nothing was overwritten |
| ![Edit patient](docs/screenshots/edit.png) | ![Conflict banner](docs/screenshots/conflict.png) |

## Keyboard shortcuts

| Key | Where | What it does |
|---|---|---|
| `/` | Patient list | Focus the search box |
| `N` | Patient list | Open the add-patient sheet |

Both are single keys and are ignored while you are typing in a field or a dialog is open. `N` is used on its own because browsers keep `Ctrl+N` and `Cmd+N` for "new window" and never pass them to a page.

## Running it locally

You need Node 24 or later and Docker.

```bash
cp .env.example .env
docker compose up -d
npm install
npm run db:migrate
npm run db:seed
npm run dev
```

Then open http://localhost:3000.

`DATABASE_URL` is the only environment variable. Docker Compose starts one Postgres container with two databases: `patients` for the app and `patients_test` for the tests.

| Script | What it does |
|---|---|
| `npm run dev` | Start the app in development mode |
| `npm run build` | Production build |
| `npm run lint` | ESLint, failing on any warning |
| `npm run typecheck` | Generate route types, then `tsc --noEmit` |
| `npm test` | Run all tests (needs the Postgres container) |
| `npm run db:generate` | Generate a migration from the Drizzle schema |
| `npm run db:migrate` | Apply migrations |
| `npm run db:seed` | Reset the data to 42 fictional patients |

## Architecture

```mermaid
flowchart LR
  Browser["Browser<br/>React, react-hook-form, TanStack Query"]
  API["Next.js route handlers<br/>zod, Drizzle ORM"]
  DB[("Postgres")]
  Browser -- "JSON over HTTP" --> API
  API -- "SQL" --> DB
```

One Next.js project holds both halves, but they only meet over HTTP. The frontend never touches the database: every read and write is a `fetch` to `/api/patients`, made through one typed client (`src/lib/api-client.ts`). There are no server actions.

| Path | Role |
|---|---|
| `src/app/api/patients/` | Route handlers. Thin: validate, call the repository, map the result to a response |
| `src/lib/patients-repo.ts` | All SQL lives here |
| `src/lib/patient-schema.ts` | The zod schemas and types shared by the forms and the API |
| `src/lib/api-client.ts` | Typed `fetch` wrappers and query keys used by the UI |
| `src/components/patients/` | The list, the add sheet, the edit screen, and their parts |
| `src/components/ui/` | shadcn/ui components, kept as generated apart from sizing |
| `src/db/` | Drizzle schema, database client, seed script |
| `tests/` | API tests against a real Postgres, and unit tests |

### API

| Method and path | Purpose |
|---|---|
| `GET /api/patients` | List. Params: `q`, `status`, `sort`, `order`, `page`, `page_size` |
| `POST /api/patients` | Create |
| `GET /api/patients/:id` | One patient with its status history |
| `PATCH /api/patients/:id` | Update any subset of fields; requires the `version` you loaded |
| `DELETE /api/patients/:id` | Soft delete |

Errors share one shape: `400` with a message per field, `404`, `409` with the latest patient, and `500` with no detail.

## Assumptions

- **One practice.** Every provider can see and edit every patient.
- **One address per patient, US only.** State is one of the 50 states or DC; ZIP is five digits or ZIP+4.
- **Any status change is allowed.** A patient can move from Churned back to Active. Every change is recorded.
- **Patients are never hard deleted.** Deleting hides the patient; the row and its history stay.
- **Two patients can share a name and date of birth.** There is no uniqueness rule on them.
- **"Not in the future" has two clocks** for date of birth. The API and the database compare against the UTC date, the only one a server can know. The forms also compare against the date where the user is, so a US evening cannot enter tomorrow. For US users the UTC date is never behind the local one, so today is always accepted.

## Decisions and why

The sketch made before building: assumptions, early decisions, the data model, the endpoints, and the conflict sequence. The text below is the current version; where the two differ, the text is right.

![Early design sketch: assumptions, decisions, data model, endpoints, and the optimistic locking sequence](docs/design-sketch.png)

[Open the sketch in Lucidchart](https://lucid.app/lucidchart/880d6894-cae1-4e9a-8f7e-b96fd43801d5/edit?invitationId=inv_628221f8-21c1-43c3-a6a8-15f67f1835da)

**Date of birth is a calendar date, not a moment in time.** It is stored as a Postgres `date` and carried as a `YYYY-MM-DD` string through the API and the form. It is never turned into a JavaScript `Date` for storage or transport, because that attaches a timezone and can move a birthday by a day. Age is worked out when shown and never stored. The date picker is the shadcn calendar with month and year dropdowns, since a birth date is usually decades back; it works with a `Date` only inside the picker and hands the form the same string.

**Optimistic locking instead of last-write-wins or locks.** Each patient has a `version`. A save sends the version it started from, and the database only applies it if that is still the current one. Last-write-wins would silently lose one person's edit, which is not acceptable for patient data. Locking a record while someone has it open would leave records stuck whenever a tab is left open. Conflicts should be rare, so the cost is one extra step in the rare case.

**Soft delete.** `deleted_at` is set and the patient disappears from every endpoint. Clinical records are not something to destroy from a row menu, and the status history stays intact for later auditing.

**A structured US address.** Separate fields for line 1, line 2, city, state, and ZIP, so each can be validated and the list can show "City, ST ZIP". A free-text address would be simpler but could not be validated or searched reliably. ZIP is text so leading zeros survive.

**A status history table.** Status is the main thing that changes about a patient here, and "when did they become active?" is an obvious next question. The event is written in the same transaction as the change, so history and current status cannot disagree.

**One validation schema for the form and the API.** The same zod schema runs in the browser for quick feedback and on the server as the real check, so the two cannot drift apart and the messages are identical. If the server still rejects a field, its message is shown on that field.

**Names sort alphabetically, not by byte.** The name sort uses an explicit ICU collation, so "de la Cruz" and "Élan" come before "Zhao" whatever locale the Postgres image was built with.

**The server does the searching, sorting, and paging.** It would have been less code to load every patient and filter in the browser, and it would have worked for 42 rows. It would not work for a real practice, and the API would have had to change shape later.

**Route handlers instead of server actions.** The brief asks for a frontend that talks to a backend through APIs. Route handlers make that boundary explicit, can be tested by calling them directly, and could serve another client.

**Monochrome status markers.** Status is shown as a shape plus a word: an empty ring, a half-filled ring, a solid circle, and a dashed ring. Coloured pills are the usual choice, but they rely on colour alone to carry meaning and compete with the one colour the app does use, red, for errors and destructive actions.

Smaller choices worth knowing about:

- **List state lives in the URL**, so a filtered, sorted view survives a refresh and can be sent to a colleague. A hand-edited or out-of-date link falls back to defaults instead of showing an error.
- **The edit form is a snapshot.** It is not refreshed in the background while you type; staleness is caught when you save.
- **A save sends only the fields that changed.**
- **Search text is matched literally.** `%` and `_` are not treated as wildcards.

## How to see the conflict state

1. Open the same patient in two browser tabs.
2. In the first tab, change the city and save.
3. In the second tab, change the ZIP code and save.

The second tab shows "This patient was updated since you opened it". The ZIP you typed is still in the field and nothing was overwritten. Saving again gives the same result. "Load latest version" asks for confirmation, then replaces the form with the saved patient.

## Testing

```bash
docker compose up -d
npm test
```

There are 128 tests. The API tests call the route handlers directly against a real Postgres database, so they exercise the validation, the SQL, the transactions, and the constraints together. They cover creating, searching, filtering, sorting, paging, updating with current and stale versions, status history, and deleting, plus inputs such as malformed JSON, malformed ids, wildcard characters in search, and pages past the end.

The unit tests cover the validation schema, the age and date helpers (including a 29 February birthday and several timezones), the URL state for the list, and the logic that builds a save from the changed fields.

There are no automated browser tests. Each screen was checked in a browser at desktop and phone width, and the main flows with the keyboard.

## Known limits

- **No authentication.** Anyone who can reach the app can read and change the data.
- **The browser Back button is not guarded.** Unsaved edits are protected against closing the tab, refreshing, and following any link in the app, but the App Router has no supported way to block Back.
- **shadcn/ui files keep exports the app does not use**, since they are kept as generated.

## With more time

- A hosted demo (Vercel with a Neon database)
- Authentication, with patients scoped to a practice (`organization_id`) and "created by" and "updated by" columns
- An audit log of who viewed and changed what
- End-to-end browser tests for the main flows
- A field-by-field comparison when a conflict happens, instead of choosing one whole version
- Address autocomplete
- Idempotency keys on create, so a retried request cannot add a patient twice
- A guard on the browser Back button

## How this was built

[SPEC.md](SPEC.md) is the spec the app was built from; it was written before any code. The build was done with Claude Code, and the commit history follows the spec's build order.
