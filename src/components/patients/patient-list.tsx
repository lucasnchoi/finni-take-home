"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { patientKeys, patientsApi } from "@/lib/api-client";
import { isOverlayOpen, isTypingTarget } from "@/lib/keyboard";
import { lastPage, nextSort } from "@/lib/list-params";
import type { ListParams, Patient } from "@/lib/patient-schema";
import { cn } from "@/lib/utils";
import { AddPatientSheet } from "./add-patient-sheet";
import { DeletePatientDialog } from "./delete-patient-dialog";
import { ListPagination } from "./list-pagination";
import { PatientSearch } from "./patient-search";
import { actionsButtonId, PatientTable, PatientTableSkeleton } from "./patient-table";
import { StatusTabs } from "./status-tabs";
import { useListParams } from "./use-list-params";

function patientCount(total: number): string {
  return total === 1 ? "1 patient" : `${total} patients`;
}

export function PatientList() {
  const { params, update } = useListParams();
  const { data, isPending, isError, isPlaceholderData, refetch } = useQuery({
    queryKey: patientKeys.list(params),
    queryFn: () => patientsApi.list(params),
    // Keep the current rows on screen while the next page or filter loads.
    placeholderData: keepPreviousData,
  });

  // A stale link or a delete can leave us past the last page; step back to it.
  const pageCount = data ? lastPage(data.total, params.page_size) : 1;
  const pastLastPage =
    data !== undefined && !isPlaceholderData && data.total > 0 && params.page > pageCount;
  useEffect(() => {
    if (pastLastPage) update({ page: pageCount });
  }, [pastLastPage, pageCount, update]);

  const onSearchChange = useCallback((q: string | undefined) => update({ q }), [update]);

  const [addOpen, setAddOpen] = useState(false);
  const [patientToDelete, setPatientToDelete] = useState<Patient | null>(null);

  // "N" opens the add sheet. Ctrl/Cmd+N does too wherever the browser lets a page
  // have it: in an ordinary tab the browser keeps that chord for "new window".
  useEffect(() => {
    function openAddSheet(event: KeyboardEvent) {
      if (event.key.toLowerCase() !== "n" || event.altKey || event.shiftKey) return;
      const withModifier = event.metaKey || event.ctrlKey;
      if (isOverlayOpen() || (!withModifier && isTypingTarget(event.target))) return;
      event.preventDefault();
      setAddOpen(true);
    }
    document.addEventListener("keydown", openAddSheet);
    return () => document.removeEventListener("keydown", openAddSheet);
  }, []);

  const sortProps = {
    sort: params.sort,
    order: params.order,
    onSortChange: (sort: ListParams["sort"]) => update(nextSort(params, sort)),
  };
  const hasFilters = Boolean(params.q || params.status);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Patients</h1>
          <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">
            {data ? patientCount(data.total) : "\u00a0"}
          </p>
        </div>
        <Button onClick={() => setAddOpen(true)} aria-keyshortcuts="N Control+N Meta+N">
          <Plus aria-hidden />
          Add patient
          <kbd
            className="ml-1 hidden size-5 items-center justify-center rounded border border-primary-foreground/30 text-xs font-normal sm:flex"
            aria-hidden
          >
            N
          </kbd>
        </Button>
      </div>

      <StatusTabs
        value={params.status}
        counts={data?.status_counts}
        onChange={(status) => update({ status })}
      />

      <PatientSearch value={params.q ?? ""} onChange={onSearchChange} />

      <div className="overflow-hidden rounded-xl border bg-card">
        {isPending ? (
          <PatientTableSkeleton rows={params.page_size} {...sortProps} />
        ) : isError ? (
          <div role="alert" className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <p className="font-medium">Could not load patients</p>
            <p className="text-sm text-muted-foreground">Check your connection and try again.</p>
            <Button variant="outline" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        ) : data.total === 0 && hasFilters ? (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <p className="font-medium">No patients match</p>
            <p className="text-sm text-muted-foreground">Try a different name or status.</p>
            <Button variant="outline" onClick={() => update({ q: undefined, status: undefined })}>
              Clear filters
            </Button>
          </div>
        ) : data.total === 0 ? (
          <div className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <p className="font-medium">No patients yet</p>
            <p className="text-sm text-muted-foreground">Add your first patient to get started.</p>
            <Button onClick={() => setAddOpen(true)}>Add patient</Button>
          </div>
        ) : (
          <div
            className={cn("overflow-x-auto transition-opacity", isPlaceholderData && "opacity-60")}
            aria-busy={isPlaceholderData}
          >
            <PatientTable patients={data.data} onDelete={setPatientToDelete} {...sortProps} />
          </div>
        )}

        {data && data.total > 0 && (
          <ListPagination
            page={params.page}
            pageSize={params.page_size}
            total={data.total}
            onPageChange={(page) => update({ page })}
            onPageSizeChange={(page_size) => update({ page_size })}
          />
        )}
      </div>

      <AddPatientSheet open={addOpen} onOpenChange={setAddOpen} />
      <DeletePatientDialog
        patient={patientToDelete}
        onOpenChange={() => setPatientToDelete(null)}
        onDeleted={() => setPatientToDelete(null)}
        returnFocusTo={(id) => document.getElementById(actionsButtonId(id))}
      />
    </div>
  );
}
