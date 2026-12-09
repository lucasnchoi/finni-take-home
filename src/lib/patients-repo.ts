import { and, desc, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import { patientStatusEvents, patients } from "@/db/schema";
import type { Patient, PatientInput, PatientWithHistory, StatusEvent } from "./patient-schema";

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
