import { handle, isUuid, notFound } from "@/lib/api-responses";
import { getPatient } from "@/lib/patients-repo";

type Context = RouteContext<"/api/patients/[id]">;

export const GET = handle(async (_request: Request, { params }: Context) => {
  const { id } = await params;
  // A malformed id can never match a patient, so it is a 404 rather than a database error.
  if (!isUuid(id)) return notFound();

  const patient = await getPatient(id);
  return patient ? Response.json(patient) : notFound();
});
