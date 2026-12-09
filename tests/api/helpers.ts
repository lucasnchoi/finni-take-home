import { asc, eq } from "drizzle-orm";
import { GET as LIST, POST } from "@/app/api/patients/route";
import { DELETE, GET, PATCH } from "@/app/api/patients/[id]/route";
import { db } from "@/db";
import { patientStatusEvents } from "@/db/schema";
import type { Patient, PatientFormValues } from "@/lib/patient-schema";

const BASE_URL = "http://localhost/api/patients";

export const UNKNOWN_ID = "00000000-0000-4000-8000-000000000000";

export function validInput(overrides: Partial<PatientFormValues> = {}): PatientFormValues {
  return {
    first_name: "Maya",
    middle_name: "Rose",
    last_name: "Okafor",
    date_of_birth: "1988-03-14",
    status: "inquiry",
    address_line1: "418 Alder Street",
    address_line2: "Apt 3B",
    city: "Portland",
    state: "OR",
    zip_code: "97205",
    ...overrides,
  };
}

function jsonRequest(method: string, url: string, body: unknown): Request {
  return new Request(url, {
    method,
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

const context = (id: string) => ({ params: Promise.resolve({ id }) });

export function post(body: unknown): Promise<Response> {
  return POST(jsonRequest("POST", BASE_URL, body));
}

/** Sends a body exactly as given, for malformed JSON. */
export function postRaw(body: string): Promise<Response> {
  return POST(new Request(BASE_URL, { method: "POST", body }));
}

/** Calls the list endpoint with a raw query string, such as "q=oka&status=active". */
export function list(query: string): Promise<Response> {
  return LIST(new Request(`${BASE_URL}?${query}`));
}

export function get(id: string): Promise<Response> {
  return GET(new Request(`${BASE_URL}/${id}`), context(id));
}

export function patch(id: string, body: unknown): Promise<Response> {
  return PATCH(jsonRequest("PATCH", `${BASE_URL}/${id}`, body), context(id));
}

export function del(id: string): Promise<Response> {
  return DELETE(new Request(`${BASE_URL}/${id}`, { method: "DELETE" }), context(id));
}

export async function seedPatient(overrides: Partial<PatientFormValues> = {}): Promise<Patient> {
  const response = await post(validInput(overrides));
  if (response.status !== 201) {
    throw new Error(`seedPatient failed with status ${response.status}`);
  }
  return (await response.json()) as Patient;
}

/** Status events for a patient, read straight from the database, oldest first. */
export async function eventsFor(patientId: string) {
  return db
    .select({
      from_status: patientStatusEvents.fromStatus,
      to_status: patientStatusEvents.toStatus,
    })
    .from(patientStatusEvents)
    .where(eq(patientStatusEvents.patientId, patientId))
    .orderBy(asc(patientStatusEvents.changedAt));
}
