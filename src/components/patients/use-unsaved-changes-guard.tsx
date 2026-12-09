"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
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

function internalHref(event: MouseEvent): string | null {
  if (event.defaultPrevented || event.button !== 0) return null;
  // Let the browser handle "open in new tab" and similar.
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return null;
  if (!(event.target instanceof Element)) return null;

  const link = event.target.closest("a[href]");
  if (!(link instanceof HTMLAnchorElement) || link.target === "_blank") return null;
  if (link.origin !== window.location.origin) return null;
  return `${link.pathname}${link.search}`;
}

/**
 * Asks before unsaved edits are lost. Covers closing or refreshing the tab, any
 * in-app link, and explicit navigation through `confirmLeave`.
 *
 * The browser Back button is not covered: the App Router has no supported way
 * to block it.
 */
export function useUnsavedChangesGuard(isDirty: boolean) {
  const router = useRouter();
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    if (!isDirty) return;

    function warnBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    function interceptLinks(event: MouseEvent) {
      const href = internalHref(event);
      if (href === null) return;
      event.preventDefault();
      setPendingHref(href);
    }

    window.addEventListener("beforeunload", warnBeforeUnload);
    // Capture phase, so this runs before the router handles the click.
    document.addEventListener("click", interceptLinks, true);
    return () => {
      window.removeEventListener("beforeunload", warnBeforeUnload);
      document.removeEventListener("click", interceptLinks, true);
    };
  }, [isDirty]);

  /** Navigates straight away when there is nothing to lose, and asks first otherwise. */
  const confirmLeave = useCallback(
    (href: string) => {
      if (isDirty) {
        setPendingHref(href);
      } else {
        router.push(href);
      }
    },
    [isDirty, router],
  );

  const dialog = (
    <AlertDialog
      open={pendingHref !== null}
      onOpenChange={(open) => {
        if (!open) setPendingHref(null);
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Leave without saving?</AlertDialogTitle>
          <AlertDialogDescription>Your unsaved changes will be lost.</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Stay</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              if (pendingHref !== null) router.push(pendingHref);
            }}
          >
            Leave
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );

  return { confirmLeave, dialog };
}
