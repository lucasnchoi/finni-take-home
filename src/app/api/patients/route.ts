import { handle, readJson, validationError } from "@/lib/api-responses";
import { patientInputSchema } from "@/lib/patient-schema";
import { createPatient } from "@/lib/patients-repo";

export const POST = handle(async (request: Request) => {
  const parsed = patientInputSchema.safeParse(await readJson(request));
  if (!parsed.success) return validationError(parsed.error);

  const patient = await createPatient(parsed.data);
  return Response.json(patient, { status: 201 });
});
