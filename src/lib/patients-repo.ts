import { and, asc, count, desc, eq, ilike, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { patientStatusEvents, patients } from "@/db/schema";
import {
  PATIENT_STATUSES,
  type ListParams,
  type Patient,
  type PatientInput,
  type PatientListResponse,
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

function toColumns(input: PatientInput) {
  return {
    firstName: input.first_name,
    middleName: input.middle_name,
    lastName: input.last_name,
    dateOfBirth: input.date_of_birth,
    status: input.status,
    addressLine1: input.address_line1,
    addressLine2: input.address_line2,
    city: input.city,
    state: input.state,
    zipCode: input.zip_code,
  };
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

const SORT_COLUMNS = {
  name: [patients.lastName, patients.firstName],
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
