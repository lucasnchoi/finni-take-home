import type { UseFormSetError } from "react-hook-form";
import { ApiError } from "./api-client";
import type { Patient, PatientFormValues, PatientInput, PatientUpdate } from "./patient-schema";

type PatientField = keyof PatientInput;

const PATIENT_FIELDS = [
  "first_name",
  "middle_name",
  "last_name",
  "date_of_birth",
  "status",
  "address_line1",
  "address_line2",
  "city",
  "state",
  "zip_code",
] as const satisfies readonly PatientField[];

function isPatientField(field: string): field is PatientField {
  return (PATIENT_FIELDS as readonly string[]).includes(field);
}

export const EMPTY_FORM_VALUES: PatientFormValues = {
  first_name: "",
  middle_name: "",
  last_name: "",
  date_of_birth: "",
  status: "inquiry",
  address_line1: "",
  address_line2: "",
  city: "",
  state: "",
  zip_code: "",
};

/** A saved patient as form values. Inputs hold strings, so null becomes "". */
export function toFormValues(patient: Patient): PatientFormValues {
  return {
    first_name: patient.first_name,
    middle_name: patient.middle_name ?? "",
    last_name: patient.last_name,
    date_of_birth: patient.date_of_birth,
    status: patient.status,
    address_line1: patient.address_line1,
    address_line2: patient.address_line2 ?? "",
    city: patient.city,
    state: patient.state,
    zip_code: patient.zip_code,
  };
}

/**
 * Shows the API's validation messages on the form.
 * Returns false when the error is something else, or names no field the form has.
 */
export function applyServerErrors(
  setError: UseFormSetError<PatientFormValues>,
  error: unknown,
): boolean {
  if (!(error instanceof ApiError) || error.body.error !== "validation") return false;

  let applied = false;
  for (const [field, message] of Object.entries(error.body.fields)) {
    if (isPatientField(field)) {
      setError(field, { type: "server", message });
      applied = true;
    }
  }
  return applied;
}

/** The PATCH body for a save: only what the user changed, plus the version they loaded. */
export function buildPatientPatch(
  dirtyFields: Partial<Record<PatientField, boolean>>,
  values: PatientInput,
  version: number,
): PatientUpdate {
  const changed = PATIENT_FIELDS.filter((field) => dirtyFields[field]);
  return { version, ...Object.fromEntries(changed.map((field) => [field, values[field]])) };
}
