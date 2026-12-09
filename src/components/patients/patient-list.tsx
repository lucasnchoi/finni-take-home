"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { patientKeys, patientsApi } from "@/lib/api-client";
import type { ListParams } from "@/lib/patient-schema";
import { PatientTable, PatientTableSkeleton } from "./patient-table";

const DEFAULT_PARAMS: ListParams = { sort: "name", order: "asc", page: 1, page_size: 10 };

function patientCount(total: number): string {
  return total === 1 ? "1 patient" : `${total} patients`;
}

export function PatientList() {
  const [params, setParams] = useState(DEFAULT_PARAMS);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: patientKeys.list(params),
    queryFn: () => patientsApi.list(params),
  });

  const sortProps = {
    sort: params.sort,
    order: params.order,
    onSortChange: (sort: ListParams["sort"]) =>
      setParams((current) => ({
        ...current,
        sort,
        order: current.sort === sort && current.order === "asc" ? "desc" : "asc",
      })),
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Patients</h1>
        <p className="mt-1 text-sm text-muted-foreground" aria-live="polite">
          {data ? patientCount(data.total) : " "}
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border bg-card">
        {isPending ? (
          <PatientTableSkeleton rows={params.page_size} {...sortProps} />
        ) : isError ? (
          <div role="alert" className="flex flex-col items-center gap-3 px-6 py-16 text-center">
            <p className="font-medium">Could not load patients</p>
            <p className="text-sm text-muted-foreground">
              Check your connection and try again.
            </p>
            <Button variant="outline" onClick={() => refetch()}>
              Try again
            </Button>
          </div>
        ) : data.total === 0 ? (
          <div className="flex flex-col items-center gap-1 px-6 py-16 text-center">
            <p className="font-medium">No patients yet</p>
            <p className="text-sm text-muted-foreground">
              Patients you add will appear here.
            </p>
          </div>
        ) : (
          <PatientTable patients={data.data} {...sortProps} />
        )}
      </div>
    </div>
  );
}
