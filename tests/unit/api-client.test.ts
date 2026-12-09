import { afterEach, describe, expect, it, vi } from "vitest";
import { ApiError, patientKeys, patientsApi } from "@/lib/api-client";

function stubFetch(response: Response) {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(response);
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("patientsApi", () => {
  it("list builds the query string and skips undefined params", async () => {
    const fetchMock = stubFetch(Response.json({ data: [] }));
    await patientsApi.list({ q: "oka", sort: "name", order: "asc", page: 2, page_size: 10 });

    const url = new URL(String(fetchMock.mock.calls[0]?.[0]), "http://localhost");
    expect(url.pathname).toBe("/api/patients");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      q: "oka",
      sort: "name",
      order: "asc",
      page: "2",
      page_size: "10",
    });
  });

  it("update sends a JSON PATCH and returns the parsed body", async () => {
    const fetchMock = stubFetch(Response.json({ id: "abc", version: 2 }));
    const result = await patientsApi.update("abc", { version: 1, city: "Salem" });

    expect(result).toEqual({ id: "abc", version: 2 });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("/api/patients/abc");
    expect(init?.method).toBe("PATCH");
    expect(JSON.parse(String(init?.body))).toEqual({ version: 1, city: "Salem" });
  });

  it("throws an ApiError carrying the status and body", async () => {
    const body = { error: "conflict", current: { id: "abc", version: 2 } };
    stubFetch(Response.json(body, { status: 409 }));

    const error = await patientsApi.update("abc", { version: 1 }).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 409, body });
  });

  it("remove resolves on 204 without parsing a body", async () => {
    stubFetch(new Response(null, { status: 204 }));
    await expect(patientsApi.remove("abc")).resolves.toBeUndefined();
  });

  it("maps a non-JSON error response to an internal error", async () => {
    stubFetch(new Response("<html>Bad gateway</html>", { status: 502 }));

    const error = await patientsApi.get("abc").catch((e: unknown) => e);
    expect(error).toMatchObject({ status: 502, body: { error: "internal" } });
  });
});

describe("patientKeys", () => {
  it("nests list and detail keys under the shared root", () => {
    const params = { sort: "name", order: "asc", page: 1, page_size: 10 } as const;
    expect(patientKeys.list(params).slice(0, 2)).toEqual(patientKeys.lists());
    expect(patientKeys.lists()[0]).toBe(patientKeys.all[0]);
    expect(patientKeys.detail("abc")).toEqual(["patients", "detail", "abc"]);
  });
});
