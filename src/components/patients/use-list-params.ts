"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useMemo } from "react";
import { applyListChange, parseListParams, toSearchString } from "@/lib/list-params";
import type { ListParams } from "@/lib/patient-schema";

/**
 * List state (search, status, sort, page) lives in the URL, so a view survives
 * a refresh and can be shared as a link.
 */
export function useListParams() {
  const searchParams = useSearchParams();
  const params = useMemo(
    () => parseListParams(new URLSearchParams(searchParams.toString())),
    [searchParams],
  );

  const update = useCallback((change: Partial<ListParams>) => {
    // Read the live URL rather than a render-time copy, so quick successive changes compose.
    const current = parseListParams(new URLSearchParams(window.location.search));
    const query = toSearchString(applyListChange(current, change));
    // Next.js keeps useSearchParams in sync with the native History API, with no server round trip.
    window.history.replaceState(null, "", query ? `?${query}` : window.location.pathname);
  }, []);

  return { params, update };
}
