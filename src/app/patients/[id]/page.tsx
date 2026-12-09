import { Suspense } from "react";
import { PatientEdit, PatientEditSkeleton } from "@/components/patients/patient-edit";

export default function PatientPage({ params }: PageProps<"/patients/[id]">) {
  return (
    // The id is only known at request time, so the page streams in behind the skeleton.
    <Suspense fallback={<PatientEditSkeleton />}>
      {params.then(({ id }) => (
        <PatientEdit id={id} />
      ))}
    </Suspense>
  );
}
