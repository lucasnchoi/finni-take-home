import { Suspense } from "react";
import { PatientList } from "@/components/patients/patient-list";

export default function PatientsPage() {
  return (
    // The list reads its state from the URL, which is only known at request time.
    <Suspense fallback={null}>
      <PatientList />
    </Suspense>
  );
}
