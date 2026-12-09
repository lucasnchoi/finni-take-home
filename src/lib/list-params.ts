import type { z } from "zod";
import { listParamsSchema, type ListParams } from "./patient-schema";

type SortState = Pick<ListParams, "sort" | "order">;

const DEFAULT_LIST_PARAMS: ListParams = {
  sort: "name",
  order: "asc",
  page: 1,
  page_size: 10,
};

const fields = listParamsSchema.shape;

/** Drops undefined filters so equal views always produce equal objects. */
function compact(params: ListParams): ListParams {
  const { q, status, ...rest } = params;
  return { ...rest, ...(q ? { q } : {}), ...(status ? { status } : {}) };
}

/**
 * Reads list state from the URL. Lenient on purpose: a hand-edited or stale link
 * falls back to the default for each bad value instead of showing an error.
 */
export function parseListParams(search: URLSearchParams): ListParams {
  const read = <Schema extends z.ZodType>(schema: Schema, key: string) =>
    schema.safeParse(search.get(key) ?? undefined).data;

  return compact({
    q: read(fields.q, "q"),
    status: read(fields.status, "status"),
    sort: read(fields.sort, "sort") ?? DEFAULT_LIST_PARAMS.sort,
    order: read(fields.order, "order") ?? DEFAULT_LIST_PARAMS.order,
    page: read(fields.page, "page") ?? DEFAULT_LIST_PARAMS.page,
    page_size: read(fields.page_size, "page_size") ?? DEFAULT_LIST_PARAMS.page_size,
  });
}

/** The query string for a view, leaving out anything that is a default. */
export function toSearchString(params: ListParams): string {
  const search = new URLSearchParams();
  if (params.q) search.set("q", params.q);
  if (params.status) search.set("status", params.status);
  if (params.sort !== DEFAULT_LIST_PARAMS.sort) search.set("sort", params.sort);
  if (params.order !== DEFAULT_LIST_PARAMS.order) search.set("order", params.order);
  if (params.page !== DEFAULT_LIST_PARAMS.page) search.set("page", String(params.page));
  if (params.page_size !== DEFAULT_LIST_PARAMS.page_size) {
    search.set("page_size", String(params.page_size));
  }
  return search.toString();
}

/** Applies a change. A new search, status, or page size starts again from page 1. */
export function applyListChange(current: ListParams, change: Partial<ListParams>): ListParams {
  const resetsPage = "q" in change || "status" in change || "page_size" in change;
  return compact({
    ...current,
    ...change,
    page: change.page ?? (resetsPage ? 1 : current.page),
  });
}

/**
 * What the search box should show when the applied search changes.
 *
 * The box sends its text to the URL after a pause, and the URL reports back a
 * moment later. If that report is just our own text returning, keep whatever the
 * user has typed since. Anything else changed from outside, so follow it.
 */
export function resolveSearchText({
  applied,
  text,
  lastSent,
}: {
  applied: string;
  text: string;
  lastSent: string | null;
}): string {
  return applied === lastSent ? text : applied;
}

/** Clicking the active column flips its direction; a new column starts ascending. */
export function nextSort(current: SortState, clicked: ListParams["sort"]): SortState {
  if (current.sort !== clicked) return { sort: clicked, order: "asc" };
  return { sort: clicked, order: current.order === "asc" ? "desc" : "asc" };
}

export function lastPage(total: number, pageSize: number): number {
  return Math.max(1, Math.ceil(total / pageSize));
}
