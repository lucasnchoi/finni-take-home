import { and, asc, count, desc, eq, ilike, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { patientStatusEvents, patients } from "@/db/schema";
import {
  PATIENT_STATUSES,
  type ListParams,
  type Patient,
  type PatientInput,
  type PatientListResponse,
  type PatientUpdate,
  type PatientWithHistory,
  type StatusEvent,
} from "./patient-schema";

/** Either the shared connection or an open transaction. */
type Executor = Pick<typeof db, "select" | "insert" | "update">;

type PatientRow = typeof patients.$inferSelect;
type StatusEventRow = typeof patientStatusEvents.$inferSelect;

/** Soft-deleted patients are invisible to every query in this module. */
const notDeleted = isNull(patients.deletedAt);

function toPatient(row: PatientRow): Patient {
  return {
    id: row.id,
    first_name: row.firstName,
    middle_name: row.middleName,
    last_name: row.lastName,
    date_of_birth: row.dateOfBirth,
    status: row.status,
    address_line1: row.addressLine1,
    address_line2: row.addressLine2,
    city: row.city,
    state: row.state,
    zip_code: row.zipCode,
    version: row.version,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

function toStatusEvent(row: StatusEventRow): StatusEvent {
  return {
    id: row.id,
    from_status: row.fromStatus,
    to_status: row.toStatus,
    changed_at: row.changedAt.toISOString(),
  };
}

const COLUMN_BY_FIELD = {
  first_name: "firstName",
  middle_name: "middleName",
  last_name: "lastName",
  date_of_birth: "dateOfBirth",
  status: "status",
  address_line1: "addressLine1",
  address_line2: "addressLine2",
  city: "city",
  state: "state",
  zip_code: "zipCode",
} as const satisfies Record<keyof PatientInput, keyof PatientRow>;

type PatientColumns = {
  [Field in keyof PatientInput as (typeof COLUMN_BY_FIELD)[Field]]: PatientInput[Field];
};

function toColumns(input: PatientInput): PatientColumns;
function toColumns(input: Partial<PatientInput>): Partial<PatientColumns>;
function toColumns(input: Partial<PatientInput>): Partial<PatientColumns> {
  const fields = Object.keys(COLUMN_BY_FIELD) as (keyof PatientInput)[];
  return Object.fromEntries(
    fields
      .filter((field) => input[field] !== undefined)
      .map((field) => [COLUMN_BY_FIELD[field], input[field]]),
  );
}

async function withHistory(executor: Executor, row: PatientRow): Promise<PatientWithHistory> {
  const events = await executor
    .select()
    .from(patientStatusEvents)
    .where(eq(patientStatusEvents.patientId, row.id))
    .orderBy(desc(patientStatusEvents.changedAt), desc(patientStatusEvents.id));
  return { ...toPatient(row), status_history: events.map(toStatusEvent) };
}

/** Inserts the patient and its first status event together, or neither. */
export async function createPatient(input: PatientInput): Promise<Patient> {
  return db.transaction(async (tx) => {
    const [row] = await tx
      .insert(patients)
      .values(toColumns(input))
      .returning();
    if (!row) throw new Error("Insert returned no row");

    await tx
      .insert(patientStatusEvents)
      .values({ patientId: row.id, fromStatus: null, toStatus: row.status });

    return toPatient(row);
  });
}

/** The patient with its status history, newest first, or null if missing or deleted. */
export async function getPatient(id: string): Promise<PatientWithHistory | null> {
  const [row] = await db
    .select()
    .from(patients)
    .where(and(eq(patients.id, id), notDeleted));
  return row ? withHistory(db, row) : null;
}

export type UpdateResult =
  | { kind: "ok"; patient: PatientWithHistory }
  | { kind: "conflict"; current: PatientWithHistory }
  | { kind: "not_found" };

/**
 * Optimistic locking: the update only applies if the caller's version is still
 * the stored one. The row is locked while we compare, so two saves cannot both
 * pass the check, and the status event commits together with the update.
 */
export async function updatePatient(id: string, update: PatientUpdate): Promise<UpdateResult> {
  const { version, ...changes } = update;

  return db.transaction(async (tx) => {
    const [current] = await tx
      .select()
      .from(patients)
      .where(and(eq(patients.id, id), notDeleted))
      .for("update");

    if (!current) return { kind: "not_found" };
    if (current.version !== version) {
      return { kind: "conflict", current: await withHistory(tx, current) };
    }

    const [updated] = await tx
      .update(patients)
      .set({ ...toColumns(changes), version: sql`${patients.version} + 1`, updatedAt: sql`now()` })
      .where(and(eq(patients.id, id), eq(patients.version, version), notDeleted))
      .returning();
    if (!updated) throw new Error("Update matched no row while holding its lock");

    if (updated.status !== current.status) {
      await tx
        .insert(patientStatusEvents)
        .values({ patientId: id, fromStatus: current.status, toStatus: updated.status });
    }

    return { kind: "ok", patient: await withHistory(tx, updated) };
  });
}

/** Soft delete. False when the patient is missing or already deleted. */
export async function deletePatient(id: string): Promise<boolean> {
  const deleted = await db
    .update(patients)
    .set({ deletedAt: sql`now()` })
    .where(and(eq(patients.id, id), notDeleted))
    .returning({ id: patients.id });
  return deleted.length > 0;
}

/**
 * Names sort with an explicit ICU collation, so the order is alphabetical on every
 * Postgres build: "de la Cruz" and "Élan" belong before "Zhao", not after it.
 */
const byName = (column: typeof patients.lastName | typeof patients.firstName) =>
  sql`${column} collate "en-x-icu"`;

const SORT_COLUMNS = {
  name: [byName(patients.lastName), byName(patients.firstName)],
  date_of_birth: [patients.dateOfBirth],
  updated_at: [patients.updatedAt],
} as const;

/**
 * Case-insensitive "contains" match. Matching against "first last" also covers
 * a match on either name alone. LIKE wildcards in the search text are escaped
 * so they are matched literally.
 */
function matchesSearch(q: string) {
  const pattern = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  return ilike(sql`${patients.firstName} || ' ' || ${patients.lastName}`, pattern);
}

export async function listPatients(params: ListParams): Promise<PatientListResponse> {
  const matchesQuery = and(notDeleted, params.q ? matchesSearch(params.q) : undefined);
  const matchesQueryAndStatus = and(
    matchesQuery,
    params.status ? eq(patients.status, params.status) : undefined,
  );
  const direction = params.order === "asc" ? asc : desc;

  const [rows, countRows] = await Promise.all([
    db
      .select()
      .from(patients)
      .where(matchesQueryAndStatus)
      // The id tiebreaker keeps pages stable when the sort values are equal.
      .orderBy(...SORT_COLUMNS[params.sort].map(direction), asc(patients.id))
      .limit(params.page_size)
      .offset((params.page - 1) * params.page_size),
    // Counts ignore the status filter, so each tab can show its own number of matches.
    db
      .select({ status: patients.status, count: count() })
      .from(patients)
      .where(matchesQuery)
      .groupBy(patients.status),
  ]);

  const status_counts = { all: 0, inquiry: 0, onboarding: 0, active: 0, churned: 0 };
  for (const status of PATIENT_STATUSES) {
    status_counts[status] = countRows.find((row) => row.status === status)?.count ?? 0;
    status_counts.all += status_counts[status];
  }

  return {
    data: rows.map(toPatient),
    page: params.page,
    page_size: params.page_size,
    total: params.status ? status_counts[params.status] : status_counts.all,
    status_counts,
  };
}
