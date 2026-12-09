"use client";

import { RadioGroup } from "radix-ui";
import { PATIENT_STATUSES, STATUS_LABELS, type PatientStatus } from "@/lib/patient-schema";

function isPatientStatus(value: string): value is PatientStatus {
  return (PATIENT_STATUSES as readonly string[]).includes(value);
}

/** A four-option radio group drawn as one segmented control. Arrow keys move the selection. */
export function StatusSegmented({
  value,
  onChange,
  onBlur,
  "aria-labelledby": labelledBy,
  "aria-describedby": describedBy,
}: {
  value: PatientStatus;
  onChange: (value: PatientStatus) => void;
  onBlur?: () => void;
  "aria-labelledby": string;
  "aria-describedby"?: string;
}) {
  return (
    <RadioGroup.Root
      value={value}
      onValueChange={(next) => {
        if (isPatientStatus(next)) onChange(next);
      }}
      onBlur={onBlur}
      orientation="horizontal"
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      className="grid grid-cols-2 gap-1 rounded-md bg-muted p-1 sm:grid-cols-4"
    >
      {PATIENT_STATUSES.map((status) => (
        <RadioGroup.Item
          key={status}
          value={status}
          className="h-11 rounded-[6px] px-3 text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=checked]:bg-background data-[state=checked]:text-foreground data-[state=checked]:shadow-xs"
        >
          {STATUS_LABELS[status]}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
