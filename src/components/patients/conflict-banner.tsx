"use client";

import { TriangleAlert } from "lucide-react";
import { useEffect, useRef } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/format";

/**
 * Shown when a save was rejected because someone else saved first. Nothing the
 * user typed is touched until they choose to load the latest version.
 */
export function ConflictBanner({
  updatedAt,
  onLoadLatest,
}: {
  /** When the other save happened. */
  updatedAt: string;
  onLoadLatest: () => void;
}) {
  const bannerRef = useRef<HTMLDivElement>(null);

  // Move focus here when the banner appears, so keyboard and screen reader users land on it.
  useEffect(() => {
    bannerRef.current?.focus();
  }, []);

  return (
    <div
      ref={bannerRef}
      role="alert"
      tabIndex={-1}
      className="flex flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-destructive/40 bg-card p-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <TriangleAlert className="size-5 shrink-0 text-destructive" aria-hidden />
      <div className="min-w-0 flex-1 basis-64 text-sm">
        <p className="font-medium">
          This patient was updated since you opened it
          <span className="font-normal text-muted-foreground">
            {" · "}
            {formatDateTime(updatedAt)}
          </span>
        </p>
        <p className="mt-1 text-muted-foreground">
          Your edits are still in the form and nothing was overwritten.
        </p>
      </div>

      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button variant="outline">Load latest version</Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Discard your edits and load the latest version?</AlertDialogTitle>
            <AlertDialogDescription>
              The form will show the patient as last saved. What you typed will be lost.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Keep my edits</AlertDialogCancel>
            <AlertDialogAction onClick={onLoadLatest}>Load latest</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
