import { durationLabel, formatDate, formatDateTime } from "@/lib/format";
import type { StatusEvent } from "@/lib/patient-schema";
import { StatusIndicator } from "./status-indicator";

/** Status changes, newest first, with how long each stage lasted. */
export function StatusTimeline({
  history,
  createdAt,
  updatedAt,
}: {
  history: StatusEvent[];
  createdAt: string;
  updatedAt: string;
}) {
  return (
    <div className="flex flex-col gap-5">
      <ol className="flex flex-col">
        {history.map((event, index) => {
          // The list is newest first, so the entry before this one is what ended this stage.
          const endedBy = history[index - 1];
          const isLast = index === history.length - 1;

          return (
            <li key={event.id} className="relative flex flex-col gap-0.5 pb-5 pl-6 last:pb-0">
              {!isLast && (
                <span
                  className="absolute top-4 bottom-0 left-[5.5px] w-px bg-border"
                  aria-hidden="true"
                />
              )}
              <StatusIndicator
                status={event.to_status}
                className="-ml-6 gap-3 text-sm font-medium [&>svg]:relative [&>svg]:bg-card"
              />
              <span className="text-sm text-muted-foreground">
                {formatDate(event.changed_at)}
                {" · "}
                {endedBy ? durationLabel(event.changed_at, endedBy.changed_at) : "current"}
              </span>
            </li>
          );
        })}
      </ol>
      <p className="border-t pt-4 text-xs text-muted-foreground">
        Record created {formatDate(createdAt)}, last saved {formatDateTime(updatedAt)}
      </p>
    </div>
  );
}
