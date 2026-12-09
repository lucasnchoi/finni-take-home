"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError, patientKeys, patientsApi } from "@/lib/api-client";
import { ageOn, displayName, formatDateOfBirth, fullName, initials } from "@/lib/format";
import { applyServerErrors, buildPatientPatch, toFormValues } from "@/lib/patient-form";
import {
  patientInputSchema,
  type PatientFormValues,
  type PatientInput,
  type PatientWithHistory,
} from "@/lib/patient-schema";
import { ConflictBanner } from "./conflict-banner";
import { DeletePatientDialog } from "./delete-patient-dialog";
import { PatientFormFields } from "./patient-form-fields";
import { StatusIndicator } from "./status-indicator";
import { StatusTimeline } from "./status-timeline";
import { useUnsavedChangesGuard } from "./use-unsaved-changes-guard";

function unsavedLabel(count: number): string {
  return count === 1 ? "1 unsaved change" : `${count} unsaved changes`;
}

function PatientBreadcrumb({ current }: { current: string }) {
  return (
    <Breadcrumb>
      <BreadcrumbList>
        <BreadcrumbItem>
          <BreadcrumbLink asChild>
            <Link href="/patients" className="inline-flex min-h-11 items-center">
              Patients
            </Link>
          </BreadcrumbLink>
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbPage>{current}</BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}

export function PatientEditSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-busy="true" aria-label="Loading patient">
      <Skeleton className="h-5 w-48" />
      <div className="flex items-center gap-4">
        <Skeleton className="size-14 rounded-full" />
        <div className="flex flex-col gap-2">
          <Skeleton className="h-7 w-56" />
          <Skeleton className="h-4 w-72" />
        </div>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="flex flex-col gap-6 rounded-xl border bg-card p-6">
          {Array.from({ length: 6 }, (_, index) => (
            <div key={index} className="flex flex-col gap-2">
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-11 w-full" />
            </div>
          ))}
        </div>
        <div className="flex flex-col gap-4 rounded-xl border bg-card p-6">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-10 w-40" />
          <Skeleton className="h-10 w-40" />
        </div>
      </div>
    </div>
  );
}

function PatientNotFound() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border bg-card px-6 py-16 text-center">
      <h1 className="text-lg font-semibold">Patient not found</h1>
      <p className="text-sm text-muted-foreground">
        This patient does not exist or has been deleted.
      </p>
      <Button asChild variant="outline">
        <Link href="/patients">Back to patients</Link>
      </Button>
    </div>
  );
}

function PatientEditView({ patient }: { patient: PatientWithHistory }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const form = useForm<PatientFormValues, unknown, PatientInput>({
    resolver: zodResolver(patientInputSchema),
    defaultValues: toFormValues(patient),
    mode: "onBlur",
  });
  const { dirtyFields, isDirty } = form.formState;
  const dirtyCount = Object.values(dirtyFields).filter(Boolean).length;
  const [saveFailed, setSaveFailed] = useState(false);
  // Set when a save is rejected with 409: the patient as someone else last saved it.
  const [conflict, setConflict] = useState<PatientWithHistory | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { confirmLeave, dialog: leaveDialog } = useUnsavedChangesGuard(isDirty);

  const save = useMutation({
    // Send only what changed, plus the version this form was loaded with.
    mutationFn: (values: PatientInput) =>
      patientsApi.update(patient.id, buildPatientPatch(dirtyFields, values, patient.version)),
    onSuccess: (saved) => {
      toast.success("Changes saved");
      setConflict(null);
      queryClient.setQueryData(patientKeys.detail(patient.id), saved);
      void queryClient.invalidateQueries({ queryKey: patientKeys.lists() });
      form.reset(toFormValues(saved));
    },
    onError: (error) => {
      if (error instanceof ApiError && error.body.error === "conflict") {
        // Keep the form, the version, and the cache exactly as they are. Saving again
        // will conflict again until the user chooses to load the latest version.
        setConflict(error.body.current);
        return;
      }
      if (applyServerErrors(form.setError, error)) return;
      if (error instanceof ApiError && error.status === 404) {
        // Deleted while this page was open: reload, which shows "Patient not found".
        void queryClient.resetQueries({ queryKey: patientKeys.detail(patient.id) });
        return;
      }
      setSaveFailed(true);
    },
  });

  function loadLatest() {
    if (!conflict) return;
    queryClient.setQueryData(patientKeys.detail(patient.id), conflict);
    form.reset(toFormValues(conflict));
    setConflict(null);
  }

  return (
    <div className="flex flex-col gap-6">
      <PatientBreadcrumb current={displayName(patient)} />

      {/* The header always shows what is saved, not what is being typed. */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-4">
          <Avatar className="size-14">
            <AvatarFallback className="text-lg font-medium">{initials(patient)}</AvatarFallback>
          </Avatar>
          <div className="min-w-0">
            <h1 className="text-2xl font-semibold tracking-tight break-words">
              {fullName(patient)}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <StatusIndicator status={patient.status} />
              <span className="text-muted-foreground">
                Born {formatDateOfBirth(patient.date_of_birth)}, age {ageOn(patient.date_of_birth)}
              </span>
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          className="text-destructive hover:text-destructive"
          onClick={() => setDeleting(true)}
        >
          Delete patient
        </Button>
      </div>

      {conflict && (
        // Keyed by version so a repeated conflict moves focus to the banner again.
        <ConflictBanner
          key={conflict.version}
          updatedAt={conflict.updated_at}
          onLoadLatest={loadLatest}
        />
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <FormProvider {...form}>
          <form
            noValidate
            className="rounded-xl border bg-card"
            onSubmit={form.handleSubmit((values) => {
              setSaveFailed(false);
              save.mutate(values);
            })}
          >
            <div className="p-6">
              <PatientFormFields layout="page" savedStatus={patient.status} />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t px-6 py-4">
              <p role="status" className="text-sm text-muted-foreground">
                {saveFailed ? (
                  <span className="text-destructive">Could not save changes. Try again.</span>
                ) : dirtyCount > 0 ? (
                  unsavedLabel(dirtyCount)
                ) : null}
              </p>
              <div className="ml-auto flex gap-2">
                <Button type="button" variant="outline" onClick={() => confirmLeave("/patients")}>
                  Cancel
                </Button>
                <Button type="submit" disabled={!isDirty || save.isPending}>
                  {save.isPending ? "Saving…" : "Save changes"}
                </Button>
              </div>
            </div>
          </form>
        </FormProvider>

        <section aria-labelledby="status-history-heading" className="rounded-xl border bg-card p-6">
          <h2 id="status-history-heading" className="mb-5 text-sm font-semibold">
            Status history
          </h2>
          <StatusTimeline
            history={patient.status_history}
            createdAt={patient.created_at}
            updatedAt={patient.updated_at}
          />
        </section>
      </div>

      {leaveDialog}
      <DeletePatientDialog
        patient={deleting ? patient : null}
        onOpenChange={setDeleting}
        // Go straight to the list: there is nothing left here to save.
        onDeleted={() => router.push("/patients")}
      />
    </div>
  );
}

export function PatientEdit({ id }: { id: string }) {
  const { data, error, isPending, refetch } = useQuery({
    queryKey: patientKeys.detail(id),
    queryFn: () => patientsApi.get(id),
    // The form is a snapshot of one version of the patient. Never swap that
    // snapshot out underneath the user; optimistic locking catches staleness on save.
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });

  if (isPending) return <PatientEditSkeleton />;

  if (error) {
    if (error instanceof ApiError && error.status === 404) return <PatientNotFound />;
    return (
      <div
        role="alert"
        className="flex flex-col items-center gap-3 rounded-xl border bg-card px-6 py-16 text-center"
      >
        <p className="font-medium">Could not load this patient</p>
        <p className="text-sm text-muted-foreground">Check your connection and try again.</p>
        <Button variant="outline" onClick={() => refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  return <PatientEditView patient={data} />;
}
