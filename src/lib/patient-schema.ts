import { z } from "zod";
import { todayLocal } from "./format";
import { US_STATE_CODES } from "./us-states";

export const PATIENT_STATUSES = ["inquiry", "onboarding", "active", "churned"] as const;
export type PatientStatus = (typeof PATIENT_STATUSES)[number];

export const STATUS_LABELS: Record<PatientStatus, string> = {
  inquiry: "Inquiry",
  onboarding: "Onboarding",
  active: "Active",
  churned: "Churned",
};

const SORT_FIELDS = ["name", "date_of_birth", "updated_at"] as const;
const SORT_ORDERS = ["asc", "desc"] as const;
export const PAGE_SIZES = [10, 20, 50] as const;

const EARLIEST_DATE_OF_BIRTH = "1900-01-01";
const DATE_OF_BIRTH_MESSAGE = "Enter a valid date of birth";
const STATE_MESSAGE = "Select a state";
const ZIP_MESSAGE = "Enter a 5-digit ZIP code";

const tooLong = (max: number) => `Must be ${max} characters or fewer`;

const requiredText = (max: number, requiredMessage: string) =>
  z.string({ error: requiredMessage }).trim().min(1, requiredMessage).max(max, tooLong(max));

/** Optional text: an empty or whitespace-only value is stored as null. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, tooLong(max))
    .nullable()
    .transform((value) => (value === "" ? null : value));

/**
 * A date of birth is a calendar date, carried as YYYY-MM-DD and never as a JS Date.
 * "Not in the future" uses the current UTC date, the same clock the database check uses.
 */
function isValidDateOfBirth(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return false;
  // Rejects dates the calendar does not have, such as 2023-02-29.
  if (parsed.toISOString().slice(0, 10) !== value) return false;
  const todayUtc = new Date().toISOString().slice(0, 10);
  return value >= EARLIEST_DATE_OF_BIRTH && value <= todayUtc;
}

const patientFields = {
  first_name: requiredText(100, "First name is required"),
  middle_name: optionalText(100),
  last_name: requiredText(100, "Last name is required"),
  date_of_birth: z
    .string({ error: DATE_OF_BIRTH_MESSAGE })
    .refine(isValidDateOfBirth, DATE_OF_BIRTH_MESSAGE),
  status: z.enum(PATIENT_STATUSES),
  address_line1: requiredText(200, "Address is required"),
  address_line2: optionalText(200),
  city: requiredText(100, "City is required"),
  state: z
    .string({ error: STATE_MESSAGE })
    .refine((value) => US_STATE_CODES.includes(value), STATE_MESSAGE),
  zip_code: z
    .string({ error: ZIP_MESSAGE })
    .trim()
    .regex(/^\d{5}(-\d{4})?$/, ZIP_MESSAGE),
};

/** The one schema behind both the forms and the API, so their messages always match. */
export const patientInputSchema = z.object({
  ...patientFields,
  middle_name: patientFields.middle_name.default(null),
  address_line2: patientFields.address_line2.default(null),
});
export type PatientFormValues = z.input<typeof patientInputSchema>;
export type PatientInput = z.output<typeof patientInputSchema>;

/**
 * What the forms validate with: the same rules, plus the user's own calendar.
 * The server can only know the UTC date, which for a US evening is already
 * tomorrow, so only the browser can say that a date is in the user's future.
 */
export const patientFormSchema = patientInputSchema.refine(
  (patient) => patient.date_of_birth <= todayLocal(),
  { path: ["date_of_birth"], message: DATE_OF_BIRTH_MESSAGE },
);

/** Any subset of patient fields, plus the version the client loaded (optimistic locking). */
export const patientUpdateSchema = z
  .object(patientFields)
  .partial()
  .extend({ version: z.number().int().min(1) });
export type PatientUpdate = z.output<typeof patientUpdateSchema>;

export const listParamsSchema = z.object({
  q: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((value) => value || undefined),
  status: z.enum(PATIENT_STATUSES).optional(),
  sort: z.enum(SORT_FIELDS).default("name"),
  order: z.enum(SORT_ORDERS).default("asc"),
  page: z.coerce.number().int().min(1).default(1),
  page_size: z.coerce.number().pipe(z.literal(PAGE_SIZES)).default(10),
});
export type ListParams = {
  q?: string;
  status?: PatientStatus;
  sort: (typeof SORT_FIELDS)[number];
  order: (typeof SORT_ORDERS)[number];
  page: number;
  page_size: (typeof PAGE_SIZES)[number];
};

export type Patient = PatientInput & {
  id: string;
  version: number;
  created_at: string;
  updated_at: string;
};

export type StatusEvent = {
  id: string;
  from_status: PatientStatus | null;
  to_status: PatientStatus;
  changed_at: string;
};

export type PatientWithHistory = Patient & { status_history: StatusEvent[] };

export type PatientListResponse = {
  data: Patient[];
  page: number;
  page_size: number;
  total: number;
  status_counts: Record<"all" | PatientStatus, number>;
};

export type ApiErrorBody =
  | { error: "validation"; fields: Record<string, string> }
  | { error: "not_found" }
  | { error: "conflict"; current: PatientWithHistory }
  | { error: "internal" };
