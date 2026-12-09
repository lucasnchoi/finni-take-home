import type { z } from "zod";
import type { ApiErrorBody, PatientWithHistory } from "./patient-schema";

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_PATTERN.test(value);
}

function errorResponse(body: ApiErrorBody, status: number): Response {
  return Response.json(body, { status });
}

/** 400 with the first message for each invalid field, keyed by field name. */
export function validationError(error: z.ZodError): Response {
  const fields: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && !(field in fields)) {
      fields[field] = issue.message;
    }
  }
  return errorResponse({ error: "validation", fields }, 400);
}

export function notFound(): Response {
  return errorResponse({ error: "not_found" }, 404);
}

export function conflict(current: PatientWithHistory): Response {
  return errorResponse({ error: "conflict", current }, 409);
}

/** The parsed JSON body, or undefined when the body is not valid JSON. */
export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return undefined;
  }
}

/**
 * Wraps a route handler so an unexpected error becomes a plain 500.
 * Only the error's name and Postgres code are logged: messages and details
 * can contain patient field values.
 */
export function handle<Args extends [Request, ...unknown[]]>(
  handler: (...args: Args) => Promise<Response>,
): (...args: Args) => Promise<Response> {
  return async (...args) => {
    try {
      return await handler(...args);
    } catch (error) {
      const name = error instanceof Error ? error.name : "UnknownError";
      const code =
        typeof error === "object" && error !== null && "code" in error ? error.code : undefined;
      console.error("Unhandled API error", { name, code });
      return errorResponse({ error: "internal" }, 500);
    }
  };
}
