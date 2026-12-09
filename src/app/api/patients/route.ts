import { handle, readJson, validationError } from "@/lib/api-responses";
import { listParamsSchema, patientInputSchema } from "@/lib/patient-schema";
import { createPatient, listPatients } from "@/lib/patients-repo";

export const GET = handle(async (request: Request) => {
  const query = Object.fromEntries(new URL(request.url).searchParams);
  const parsed = listParamsSchema.safeParse(query);
  if (!parsed.success) return validationError(parsed.error);

  return Response.json(await listPatients(parsed.data));
});

export const POST = handle(async (request: Request) => {
  const parsed = patientInputSchema.safeParse(await readJson(request));
  if (!parsed.success) return validationError(parsed.error);

  const patient = await createPatient(parsed.data);
  return Response.json(patient, { status: 201 });
});
