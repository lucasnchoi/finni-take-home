import {
  conflict,
  handle,
  isUuid,
  notFound,
  readJson,
  validationError,
} from "@/lib/api-responses";
import { patientUpdateSchema } from "@/lib/patient-schema";
import { deletePatient, getPatient, updatePatient } from "@/lib/patients-repo";

type Context = RouteContext<"/api/patients/[id]">;

export const GET = handle(async (_request: Request, { params }: Context) => {
  const { id } = await params;
  // A malformed id can never match a patient, so it is a 404 rather than a database error.
  if (!isUuid(id)) return notFound();

  const patient = await getPatient(id);
  return patient ? Response.json(patient) : notFound();
});

export const PATCH = handle(async (request: Request, { params }: Context) => {
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const parsed = patientUpdateSchema.safeParse(await readJson(request));
  if (!parsed.success) return validationError(parsed.error);

  const result = await updatePatient(id, parsed.data);
  switch (result.kind) {
    case "ok":
      return Response.json(result.patient);
    case "conflict":
      return conflict(result.current);
    case "not_found":
      return notFound();
  }
});

export const DELETE = handle(async (_request: Request, { params }: Context) => {
  const { id } = await params;
  if (!isUuid(id)) return notFound();

  const deleted = await deletePatient(id);
  return deleted ? new Response(null, { status: 204 }) : notFound();
});
