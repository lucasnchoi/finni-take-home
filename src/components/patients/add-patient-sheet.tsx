"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { patientKeys, patientsApi } from "@/lib/api-client";
import { applyServerErrors, EMPTY_FORM_VALUES } from "@/lib/patient-form";
import {
  patientInputSchema,
  type PatientFormValues,
  type PatientInput,
} from "@/lib/patient-schema";
import { PatientFormFields } from "./patient-form-fields";

function attentionLabel(count: number): string {
  return count === 1 ? "1 field needs attention" : `${count} fields need attention`;
}

function AddPatientForm({
  onDirtyChange,
  onCancel,
  onAdded,
}: {
  onDirtyChange: (dirty: boolean) => void;
  onCancel: () => void;
  onAdded: () => void;
}) {
  const queryClient = useQueryClient();
  const form = useForm<PatientFormValues, unknown, PatientInput>({
    resolver: zodResolver(patientInputSchema),
    defaultValues: EMPTY_FORM_VALUES,
    mode: "onBlur",
  });
  const { errors, isDirty, submitCount } = form.formState;
  const [requestFailed, setRequestFailed] = useState(false);

  const createPatient = useMutation({
    mutationFn: patientsApi.create,
    onSuccess: async () => {
      toast.success("Patient added");
      await queryClient.invalidateQueries({ queryKey: patientKeys.lists() });
      onAdded();
    },
    onError: (error) => {
      // A 400 means the server disagreed with a field; show its messages in place.
      setRequestFailed(!applyServerErrors(form.setError, error));
    },
  });

  // The sheet needs to know about unsaved input before it lets itself close.
  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  const errorCount = Object.keys(errors).length;

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="flex min-h-0 flex-1 flex-col"
        onSubmit={form.handleSubmit((values) => {
          setRequestFailed(false);
          createPatient.mutate(values);
        })}
      >
        <div className="flex-1 overflow-y-auto px-6 pb-6">
          <PatientFormFields layout="sheet" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t px-6 py-4">
          <p role="status" className="text-sm text-destructive">
            {requestFailed
              ? "Could not add patient. Try again."
              : submitCount > 0 && errorCount > 0
                ? attentionLabel(errorCount)
                : null}
          </p>
          <div className="ml-auto flex gap-2">
            <Button type="button" variant="outline" onClick={onCancel}>
              Cancel
            </Button>
            <Button type="submit" disabled={createPatient.isPending}>
              {createPatient.isPending ? "Adding…" : "Add patient"}
            </Button>
          </div>
        </div>
      </form>
    </FormProvider>
  );
}

export function AddPatientSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [dirty, setDirty] = useState(false);
  const [confirmingDiscard, setConfirmingDiscard] = useState(false);
  // The sheet has no built-in trigger, so we return focus to whatever opened it ourselves.
  const openedFrom = useRef<HTMLElement | null>(null);

  function close() {
    setDirty(false);
    setConfirmingDiscard(false);
    onOpenChange(false);
  }

  /** Every way of leaving (X, Cancel, Escape, clicking outside) goes through here. */
  function requestClose() {
    if (dirty) {
      setConfirmingDiscard(true);
    } else {
      close();
    }
  }

  return (
    <>
      <Sheet open={open} onOpenChange={(next) => (next ? onOpenChange(true) : requestClose())}>
        <SheetContent
          className="flex flex-col gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl"
          onOpenAutoFocus={() => {
            openedFrom.current =
              document.activeElement instanceof HTMLElement ? document.activeElement : null;
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            openedFrom.current?.focus();
          }}
        >
          <SheetHeader className="px-6 pt-6 pb-4">
            <SheetTitle>Add patient</SheetTitle>
            <SheetDescription>All fields are required unless marked optional.</SheetDescription>
          </SheetHeader>
          {/* Mounted only while open, so each visit starts from a blank form. */}
          <AddPatientForm onDirtyChange={setDirty} onCancel={requestClose} onAdded={close} />
        </SheetContent>
      </Sheet>

      <AlertDialog open={confirmingDiscard} onOpenChange={setConfirmingDiscard}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard this patient?</AlertDialogTitle>
            <AlertDialogDescription>
              What you have entered has not been saved and will be lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep editing</AlertDialogCancel>
            <AlertDialogAction onClick={close}>Discard</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
