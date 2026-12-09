"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { ApiError, patientKeys, patientsApi } from "@/lib/api-client";
import { displayName, type NameParts } from "@/lib/format";

type PatientToDelete = NameParts & { id: string };

/** Confirmation for the soft delete. Open whenever `patient` is set. */
export function DeletePatientDialog({
  patient,
  onOpenChange,
  onDeleted,
  returnFocusTo,
}: {
  patient: PatientToDelete | null;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
  /**
   * Where focus goes when the dialog closes. Defaults to whatever had focus when
   * it opened; a menu that closes itself first needs to say so explicitly.
   */
  returnFocusTo?: (patientId: string) => HTMLElement | null;
}) {
  const queryClient = useQueryClient();
  // The dialog has no built-in trigger, so we return focus to whatever opened it ourselves.
  const openedFrom = useRef<HTMLElement | null>(null);

  // Keep showing the name while the dialog animates closed.
  const [shown, setShown] = useState(patient);
  if (patient && patient !== shown) setShown(patient);

  const remove = useMutation({
    mutationFn: async (id: string) => {
      try {
        await patientsApi.remove(id);
      } catch (error) {
        // Already deleted (another tab, a double click): the outcome is what the user asked for.
        if (!(error instanceof ApiError && error.status === 404)) throw error;
      }
    },
    onSuccess: async () => {
      toast.success("Patient deleted");
      onDeleted();
      await queryClient.invalidateQueries({ queryKey: patientKeys.lists() });
    },
  });

  return (
    <AlertDialog
      open={patient !== null}
      onOpenChange={(open) => {
        if (remove.isPending) return;
        if (!open) remove.reset();
        onOpenChange(open);
      }}
    >
      <AlertDialogContent
        onOpenAutoFocus={() => {
          openedFrom.current =
            document.activeElement instanceof HTMLElement ? document.activeElement : null;
        }}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const target = (shown && returnFocusTo?.(shown.id)) ?? openedFrom.current;
          if (target?.isConnected) target.focus();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>Delete {shown ? displayName(shown) : "patient"}?</AlertDialogTitle>
          <AlertDialogDescription>This removes the patient from the list.</AlertDialogDescription>
        </AlertDialogHeader>
        {remove.isError && (
          <p role="alert" className="text-sm text-destructive">
            Could not delete this patient. Try again.
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={remove.isPending}>Cancel</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={remove.isPending}
            onClick={() => {
              if (patient) remove.mutate(patient.id);
            }}
          >
            {remove.isPending ? "Deleting…" : "Delete patient"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
