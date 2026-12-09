import { describe, expect, it } from "vitest";
import type { StatusEvent } from "@/lib/patient-schema";
import { eventsFor, get, patch, seedPatient, UNKNOWN_ID } from "./helpers";

describe("PATCH /api/patients/:id", () => {
  it("with the current version returns 200, increments the version, and moves updated_at", async () => {
    const patient = await seedPatient();
    const response = await patch(patient.id, { version: 1, city: "Salem" });
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body).toMatchObject({ city: "Salem", version: 2, first_name: "Maya", zip_code: "97205" });
    expect(new Date(body.updated_at).getTime()).toBeGreaterThan(
      new Date(patient.updated_at).getTime(),
    );
    expect(body.created_at).toBe(patient.created_at);
    expect(body.status_history).toHaveLength(1);
  });

  it("with a stale version returns 409 with the current patient and changes nothing", async () => {
    const patient = await seedPatient();
    await patch(patient.id, { version: 1, city: "Salem" });

    const response = await patch(patient.id, { version: 1, city: "Eugene", status: "active" });
    expect(response.status).toBe(409);

    const body = await response.json();
    expect(body.error).toBe("conflict");
    expect(body.current).toMatchObject({ city: "Salem", version: 2, status: "inquiry" });
    expect(body.current.status_history).toHaveLength(1);

    const stored = await (await get(patient.id)).json();
    expect(stored).toMatchObject({ city: "Salem", version: 2, status: "inquiry" });
    expect(await eventsFor(patient.id)).toHaveLength(1);
  });

  it("writes exactly one event when the status changes, newest first in the response", async () => {
    const patient = await seedPatient();
    const body = await (await patch(patient.id, { version: 1, status: "active" })).json();

    expect(body.status).toBe("active");
    expect(
      body.status_history.map((event: StatusEvent) => [event.from_status, event.to_status]),
    ).toEqual([
      ["inquiry", "active"],
      [null, "inquiry"],
    ]);
  });

  it("writes no event when other fields change or the same status is sent", async () => {
    const patient = await seedPatient();
    await patch(patient.id, { version: 1, city: "Salem" });
    const response = await patch(patient.id, { version: 2, status: "inquiry" });

    expect(response.status).toBe(200);
    expect(await eventsFor(patient.id)).toHaveLength(1);
  });

  it("clears an optional field sent as an empty string", async () => {
    const patient = await seedPatient({ middle_name: "Rose" });
    const body = await (await patch(patient.id, { version: 1, middle_name: "" })).json();
    expect(body.middle_name).toBeNull();
    expect(body.address_line2).toBe("Apt 3B");
  });

  it("returns 400 with the field message for an invalid field", async () => {
    const patient = await seedPatient();
    const response = await patch(patient.id, { version: 1, zip_code: "abc" });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "validation",
      fields: { zip_code: "Enter a 5-digit ZIP code" },
    });
  });

  it.each([{ city: "Salem" }, { version: 1, last_name: null }, { version: "1" }, []])(
    "returns 400 and changes nothing for the body %j",
    async (body) => {
      const patient = await seedPatient();
      expect((await patch(patient.id, body)).status).toBe(400);
      expect((await (await get(patient.id)).json()).version).toBe(1);
    },
  );

  it.each([UNKNOWN_ID, "nope"])("returns 404 for the id %s", async (id) => {
    const response = await patch(id, { version: 1, city: "Salem" });
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "not_found" });
  });
});
