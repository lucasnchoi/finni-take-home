import { describe, expect, it } from "vitest";
import { eventsFor, get, post, postRaw, seedPatient, UNKNOWN_ID, validInput } from "./helpers";

describe("POST /api/patients", () => {
  it("returns 201 with the patient and writes an initial status event", async () => {
    const response = await post(validInput({ status: "onboarding" }));
    expect(response.status).toBe(201);

    const patient = await response.json();
    expect(patient).toMatchObject({
      first_name: "Maya",
      middle_name: "Rose",
      last_name: "Okafor",
      status: "onboarding",
      version: 1,
    });
    expect(patient.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(patient.created_at).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(patient).not.toHaveProperty("deleted_at");
    expect(await eventsFor(patient.id)).toEqual([{ from_status: null, to_status: "onboarding" }]);
  });

  it("rejects a missing last name, a future date of birth, and a bad ZIP with a message per field", async () => {
    const response = await post(
      validInput({ last_name: "", date_of_birth: "2999-01-01", zip_code: "9720" }),
    );
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "validation",
      fields: {
        last_name: "Last name is required",
        date_of_birth: "Enter a valid date of birth",
        zip_code: "Enter a 5-digit ZIP code",
      },
    });
  });

  it("stores empty optional fields as null and trims names", async () => {
    const patient = await seedPatient({ first_name: "  Maya ", middle_name: "", address_line2: "" });
    expect(patient).toMatchObject({ first_name: "Maya", middle_name: null, address_line2: null });
  });

  it.each(["{", "[]", "null", '"text"'])("returns 400 for the body %s", async (body) => {
    const response = await postRaw(body);
    expect(response.status).toBe(400);
    expect((await response.json()).error).toBe("validation");
  });
});

describe("GET /api/patients/:id", () => {
  it("returns the patient with its status history", async () => {
    const created = await seedPatient();
    const response = await get(created.id);
    expect(response.status).toBe(200);

    const body = await response.json();
    expect(body).toMatchObject({ id: created.id, version: 1, last_name: "Okafor" });
    expect(body.status_history).toHaveLength(1);
    expect(body.status_history[0]).toMatchObject({ from_status: null, to_status: "inquiry" });
  });

  it("round-trips the date of birth and a leading-zero ZIP unchanged", async () => {
    const created = await seedPatient({ date_of_birth: "1988-03-14", zip_code: "02101" });
    const fetched = await (await get(created.id)).json();
    expect(created.date_of_birth).toBe("1988-03-14");
    expect(fetched.date_of_birth).toBe("1988-03-14");
    expect(fetched.zip_code).toBe("02101");
  });

  it.each([UNKNOWN_ID, "not-a-uuid"])("returns 404 for the id %s", async (id) => {
    const response = await get(id);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "not_found" });
  });
});
