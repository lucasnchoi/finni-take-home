import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { db } from "@/db";
import { patients } from "@/db/schema";
import { del, eventsFor, get, list, patch, seedPatient, UNKNOWN_ID } from "./helpers";

describe("DELETE /api/patients/:id", () => {
  it("returns 204 with no body, and the patient disappears from list and get", async () => {
    const patient = await seedPatient();
    await seedPatient({ first_name: "Liam" });

    const response = await del(patient.id);
    expect(response.status).toBe(204);
    expect(await response.text()).toBe("");

    expect((await get(patient.id)).status).toBe(404);
    const body = await (await list("")).json();
    expect(body.total).toBe(1);
    expect(body.status_counts.all).toBe(1);
    expect(body.data[0].first_name).toBe("Liam");
  });

  it("returns 404 for a second delete, an unknown id, and a malformed id", async () => {
    const patient = await seedPatient();
    await del(patient.id);

    for (const id of [patient.id, UNKNOWN_ID, "nope"]) {
      const response = await del(id);
      expect(response.status).toBe(404);
      expect(await response.json()).toEqual({ error: "not_found" });
    }
  });

  it("refuses updates to a deleted patient", async () => {
    const patient = await seedPatient();
    await del(patient.id);
    expect((await patch(patient.id, { version: 1, city: "Salem" })).status).toBe(404);
  });

  it("keeps the row and its history, with deleted_at set", async () => {
    const patient = await seedPatient();
    await del(patient.id);

    const rows = await db.select().from(patients).where(eq(patients.id, patient.id));
    expect(rows).toHaveLength(1);
    expect(rows[0]?.deletedAt).toBeInstanceOf(Date);
    expect(await eventsFor(patient.id)).toHaveLength(1);
  });
});
