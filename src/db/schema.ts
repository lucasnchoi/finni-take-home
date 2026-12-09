import { sql } from "drizzle-orm";
import {
  char,
  check,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const patientStatus = pgEnum("patient_status", [
  "inquiry",
  "onboarding",
  "active",
  "churned",
]);

export const patients = pgTable(
  "patients",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    firstName: text("first_name").notNull(),
    middleName: text("middle_name"),
    lastName: text("last_name").notNull(),
    // String mode: a date of birth is a calendar date, never an instant in time.
    dateOfBirth: date("date_of_birth", { mode: "string" }).notNull(),
    status: patientStatus("status").notNull().default("inquiry"),
    addressLine1: text("address_line1").notNull(),
    addressLine2: text("address_line2"),
    city: text("city").notNull(),
    state: char("state", { length: 2 }).notNull(),
    // Text, so leading zeros survive.
    zipCode: text("zip_code").notNull(),
    version: integer("version").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    check("patients_first_name_check", sql`length(trim(${table.firstName})) > 0`),
    check("patients_last_name_check", sql`length(trim(${table.lastName})) > 0`),
    check("patients_date_of_birth_check", sql`${table.dateOfBirth} <= current_date`),
    check("patients_zip_code_check", sql`${table.zipCode} ~ '^\\d{5}(-\\d{4})?$'`),
    index("patients_name_idx")
      .on(table.lastName, table.firstName)
      .where(sql`${table.deletedAt} is null`),
    index("patients_status_idx").on(table.status).where(sql`${table.deletedAt} is null`),
  ],
);

export const patientStatusEvents = pgTable(
  "patient_status_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    patientId: uuid("patient_id")
      .notNull()
      .references(() => patients.id),
    // Null on the event written when the patient is created.
    fromStatus: patientStatus("from_status"),
    toStatus: patientStatus("to_status").notNull(),
    changedAt: timestamp("changed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("patient_status_events_patient_idx").on(table.patientId, table.changedAt.desc()),
  ],
);
