import { describe, expect, it } from "vitest";
import {
  applyListChange,
  lastPage,
  nextSort,
  parseListParams,
  resolveSearchText,
  toSearchString,
} from "@/lib/list-params";
import type { ListParams } from "@/lib/patient-schema";

const defaults: ListParams = { sort: "name", order: "asc", page: 1, page_size: 10 };

describe("parseListParams", () => {
  it("uses the defaults for an empty query", () => {
    expect(parseListParams(new URLSearchParams(""))).toEqual(defaults);
  });

  it("falls back per field on invalid values and keeps the valid ones", () => {
    const search = new URLSearchParams("page=abc&status=nope&page_size=7&sort=updated_at&q=oka");
    expect(parseListParams(search)).toEqual({ ...defaults, q: "oka", sort: "updated_at" });
  });

  it("ignores unknown params and a blank search", () => {
    expect(parseListParams(new URLSearchParams("utm_source=mail&q=%20%20"))).toEqual(defaults);
  });
});

describe("toSearchString", () => {
  it("is empty when everything is a default", () => {
    expect(toSearchString(defaults)).toBe("");
  });

  it("round-trips non-default values through the URL", () => {
    const params: ListParams = {
      q: "maya oka",
      status: "active",
      sort: "date_of_birth",
      order: "desc",
      page: 2,
      page_size: 20,
    };
    expect(parseListParams(new URLSearchParams(toSearchString(params)))).toEqual(params);
  });

  it("only includes what differs from the defaults", () => {
    expect(toSearchString({ ...defaults, page: 3 })).toBe("page=3");
  });
});

describe("applyListChange", () => {
  const current: ListParams = { ...defaults, page: 3 };

  it("goes back to page 1 when the search, status, or page size changes", () => {
    expect(applyListChange(current, { q: "a" }).page).toBe(1);
    expect(applyListChange(current, { status: "active" }).page).toBe(1);
    expect(applyListChange(current, { page_size: 20 }).page).toBe(1);
  });

  it("keeps the page when only the sort changes", () => {
    expect(applyListChange(current, { order: "desc" }).page).toBe(3);
    expect(applyListChange(current, { sort: "updated_at" }).page).toBe(3);
  });

  it("lets a filter be cleared", () => {
    const filtered: ListParams = { ...defaults, q: "oka", status: "active" };
    expect(applyListChange(filtered, { q: undefined, status: undefined })).toEqual(defaults);
  });
});

describe("nextSort", () => {
  it("toggles the direction of the active column", () => {
    expect(nextSort({ sort: "name", order: "asc" }, "name")).toEqual({ sort: "name", order: "desc" });
    expect(nextSort({ sort: "name", order: "desc" }, "name")).toEqual({ sort: "name", order: "asc" });
  });

  it("starts a newly chosen column ascending", () => {
    expect(nextSort({ sort: "name", order: "desc" }, "updated_at")).toEqual({
      sort: "updated_at",
      order: "asc",
    });
  });
});

describe("lastPage", () => {
  it("is the number of pages, and at least 1", () => {
    expect(lastPage(42, 10)).toBe(5);
    expect(lastPage(40, 10)).toBe(4);
    expect(lastPage(1, 50)).toBe(1);
    expect(lastPage(0, 10)).toBe(1);
  });
});

describe("resolveSearchText", () => {
  it("keeps what the user has typed since their own search was applied", () => {
    // "ma" was sent, the user typed "y", and only then does the URL report "ma".
    expect(resolveSearchText({ applied: "ma", text: "may", lastSent: "ma" })).toBe("may");
  });

  it("follows a search that changed from outside, such as Clear filters", () => {
    expect(resolveSearchText({ applied: "", text: "may", lastSent: "ma" })).toBe("");
    expect(resolveSearchText({ applied: "oka", text: "", lastSent: null })).toBe("oka");
  });
});
