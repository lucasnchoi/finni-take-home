import { STATUS_LABELS, type PatientStatus } from "@/lib/patient-schema";
import { cn } from "@/lib/utils";

/**
 * Status is told apart by shape, not colour: an empty ring, a half-filled ring,
 * a solid circle, and a dashed ring. Colour stays reserved for errors.
 */
function StatusMarker({ status }: { status: PatientStatus }) {
  return (
    <svg
      viewBox="0 0 12 12"
      className="size-3 shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      aria-hidden="true"
    >
      {status === "inquiry" && <circle cx="6" cy="6" r="5" />}
      {status === "onboarding" && (
        <>
          <circle cx="6" cy="6" r="5" />
          <path d="M6 1a5 5 0 0 1 0 10z" fill="currentColor" stroke="none" />
        </>
      )}
      {status === "active" && <circle cx="6" cy="6" r="5" fill="currentColor" />}
      {status === "churned" && <circle cx="6" cy="6" r="5" strokeDasharray="2 2" />}
    </svg>
  );
}

export function StatusIndicator({
  status,
  className,
}: {
  status: PatientStatus;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 whitespace-nowrap",
        status === "churned" && "text-muted-foreground",
        className,
      )}
    >
      <StatusMarker status={status} />
      {STATUS_LABELS[status]}
    </span>
  );
}
