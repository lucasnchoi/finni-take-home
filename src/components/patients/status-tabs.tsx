import {
  PATIENT_STATUSES,
  STATUS_LABELS,
  type PatientListResponse,
  type PatientStatus,
} from "@/lib/patient-schema";
import { cn } from "@/lib/utils";

type TabValue = "all" | PatientStatus;

const TABS: { value: TabValue; label: string }[] = [
  { value: "all", label: "All" },
  ...PATIENT_STATUSES.map((status) => ({ value: status, label: STATUS_LABELS[status] })),
];

/**
 * Underline tabs that filter the list by status. They are toggle buttons rather
 * than ARIA tabs because every option shows the same table, filtered.
 */
export function StatusTabs({
  value,
  counts,
  onChange,
}: {
  value: PatientStatus | undefined;
  counts: PatientListResponse["status_counts"] | undefined;
  onChange: (status: PatientStatus | undefined) => void;
}) {
  const current: TabValue = value ?? "all";

  return (
    <div
      role="group"
      aria-label="Filter by status"
      className="flex gap-2 overflow-x-auto overflow-y-hidden border-b [scrollbar-width:none] sm:gap-4"
    >
      {TABS.map((tab) => {
        const selected = tab.value === current;
        return (
          <button
            key={tab.value}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(tab.value === "all" ? undefined : tab.value)}
            className={cn(
              "inline-flex h-11 shrink-0 items-center gap-2 border-b-2 px-1 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
              selected
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {tab.label}
            <span className="text-xs font-normal text-muted-foreground tabular-nums">
              {counts ? counts[tab.value] : "–"}
            </span>
          </button>
        );
      })}
    </div>
  );
}
