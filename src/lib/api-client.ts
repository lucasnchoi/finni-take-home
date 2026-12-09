import type {
  ApiErrorBody,
  ListParams,
  Patient,
  PatientInput,
  PatientListResponse,
  PatientUpdate,
  PatientWithHistory,
} from "./patient-schema";

const BASE_PATH = "/api/patients";

/** A non-2xx response from the API, with its status and parsed error body. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: ApiErrorBody;

  constructor(status: number, body: ApiErrorBody) {
    super(`API request failed with status ${status}`);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

async function request<T>(path: string, init?: { method: string; body?: unknown }): Promise<T> {
  const response = await fetch(path, {
    method: init?.method,
    headers: init?.body === undefined ? undefined : { "content-type": "application/json" },
    body: init?.body === undefined ? undefined : JSON.stringify(init.body),
  });

  if (!response.ok) {
    // A proxy or crash page is not JSON; treat it as an internal error.
    const body = (await response.json().catch(() => ({ error: "internal" }))) as ApiErrorBody;
    throw new ApiError(response.status, body);
  }

  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

function toQueryString(params: ListParams): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) search.set(key, String(value));
  }
  return search.toString();
}

/** Every call the frontend makes to the backend goes through here. */
export const patientsApi = {
  list: (params: ListParams) =>
    request<PatientListResponse>(`${BASE_PATH}?${toQueryString(params)}`),
  get: (id: string) => request<PatientWithHistory>(`${BASE_PATH}/${id}`),
  create: (input: PatientInput) => request<Patient>(BASE_PATH, { method: "POST", body: input }),
  update: (id: string, body: PatientUpdate) =>
    request<PatientWithHistory>(`${BASE_PATH}/${id}`, { method: "PATCH", body }),
  remove: (id: string) => request<void>(`${BASE_PATH}/${id}`, { method: "DELETE" }),
};

/** TanStack Query keys. Invalidating `lists()` refreshes every list view at once. */
export const patientKeys = {
  all: ["patients"] as const,
  lists: () => [...patientKeys.all, "list"] as const,
  list: (params: ListParams) => [...patientKeys.lists(), params] as const,
  detail: (id: string) => [...patientKeys.all, "detail", id] as const,
};
