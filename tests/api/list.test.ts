import { beforeEach, describe, expect, it } from "vitest";
import type { Patient, PatientListResponse } from "@/lib/patient-schema";
import { list, seedPatient } from "./helpers";

async function listBody(query: string): Promise<PatientListResponse> {
  const response = await list(query);
  expect(response.status).toBe(200);
  return (await response.json()) as PatientListResponse;
}

const names = async (query: string) =>
  (await listBody(query)).data.map((patient: Patient) => `${patient.first_name} ${patient.last_name}`);

describe("GET /api/patients", () => {
  describe("with four patients", () => {
    beforeEach(async () => {
      // Created in this order, so Noah Mayfield has the latest updated_at.
      await seedPatient({ first_name: "Maya", last_name: "Okafor", status: "active", date_of_birth: "1988-03-14" });
      await seedPatient({ first_name: "Liam", last_name: "Chen", status: "inquiry", date_of_birth: "2001-07-02" });
      await seedPatient({ first_name: "Ana", last_name: "Okafor", status: "churned", date_of_birth: "1975-11-30" });
      await seedPatient({ first_name: "Noah", last_name: "Mayfield", status: "active", date_of_birth: "1990-01-20" });
    });

    it("defaults to page 1, ten rows, sorted by last then first name", async () => {
      const body = await listBody("");
      expect(body).toMatchObject({ page: 1, page_size: 10, total: 4 });
      expect(body.data.map((patient) => patient.first_name)).toEqual(["Liam", "Noah", "Ana", "Maya"]);
      expect(body.data[0]).not.toHaveProperty("status_history");
    });

    it("searches first name, last name, and \"first last\" without regard to case", async () => {
      expect(await names("q=LIAM")).toEqual(["Liam Chen"]);
      expect(await names("q=kaf")).toEqual(["Ana Okafor", "Maya Okafor"]);
      expect(await names("q=maya%20oka")).toEqual(["Maya Okafor"]);
      expect(await names("q=may")).toEqual(["Noah Mayfield", "Maya Okafor"]);
    });

    it("treats % and _ in the search as literal characters", async () => {
      expect(await names("q=%25")).toEqual([]);
      expect(await names("q=_")).toEqual([]);
      expect(await names("q=%5C")).toEqual([]);
    });

    it("filters by status", async () => {
      expect(await names("status=active")).toEqual(["Noah Mayfield", "Maya Okafor"]);
    });

    it("reports status_counts for the search, ignoring the status filter", async () => {
      const body = await listBody("q=okafor&status=active");
      expect(body.total).toBe(1);
      expect(body.status_counts).toEqual({ all: 2, inquiry: 0, onboarding: 0, active: 1, churned: 1 });
    });

    it("sorts by each field in both directions", async () => {
      expect(await names("sort=date_of_birth&order=asc")).toEqual([
        "Ana Okafor",
        "Maya Okafor",
        "Noah Mayfield",
        "Liam Chen",
      ]);
      expect((await names("sort=date_of_birth&order=desc"))[0]).toBe("Liam Chen");
      expect((await names("sort=updated_at&order=desc"))[0]).toBe("Noah Mayfield");
      expect((await names("sort=updated_at&order=asc"))[0]).toBe("Maya Okafor");
      expect(await names("sort=name&order=desc")).toEqual([
        "Maya Okafor",
        "Ana Okafor",
        "Noah Mayfield",
        "Liam Chen",
      ]);
    });

    it("returns empty data with the true total for a page past the end", async () => {
      expect(await listBody("page=9")).toMatchObject({ data: [], total: 4, page: 9 });
    });

    it.each(["page=0", "page=abc", "page_size=7", "status=nope", "sort=city", "order=up"])(
      "returns 400 for %s",
      async (query) => {
        const response = await list(query);
        expect(response.status).toBe(400);
        expect((await response.json()).error).toBe("validation");
      },
    );
  });

  it("paginates identical names with stable totals and no overlap", async () => {
    for (let i = 0; i < 25; i += 1) {
      await seedPatient();
    }

    const pages = await Promise.all([1, 2, 3].map((page) => listBody(`page=${page}&page_size=10`)));
    expect(pages.map((page) => page.data.length)).toEqual([10, 10, 5]);
    expect(pages.map((page) => page.total)).toEqual([25, 25, 25]);

    const ids = pages.flatMap((page) => page.data.map((patient) => patient.id));
    expect(new Set(ids).size).toBe(25);
  });

  it("sorts names alphabetically regardless of case and accents", async () => {
    for (const last_name of ["Zhao", "de la Cruz", "Élan", "Adams"]) {
      await seedPatient({ last_name });
    }
    const body = await listBody("");
    expect(body.data.map((patient) => patient.last_name)).toEqual([
      "Adams",
      "de la Cruz",
      "Élan",
      "Zhao",
    ]);
  });

  it("returns zero counts when there are no patients", async () => {
    expect(await listBody("")).toEqual({
      data: [],
      page: 1,
      page_size: 10,
      total: 0,
      status_counts: { all: 0, inquiry: 0, onboarding: 0, active: 0, churned: 0 },
    });
  });
});
