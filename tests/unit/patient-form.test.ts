import { describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/api-client";
import {
  applyServerErrors,
  buildPatientPatch,
  EMPTY_FORM_VALUES,
  toFormValues,
} from "@/lib/patient-form";
import { patientInputSchema, type Patient, type PatientInput } from "@/lib/patient-schema";

const input: PatientInput = {
  first_name: "Maya",
  middle_name: null,
  last_name: "Okafor",
  date_of_birth: "1988-03-14",
  status: "active",
  address_line1: "418 Alder Street",
  address_line2: null,
  city: "Portland",
  state: "OR",
  zip_code: "97205",
};

const patient: Patient = {
  ...input,
  id: "48ae5629-f10c-4b1f-a199-c76d16271585",
  version: 3,
  created_at: "2026-11-04T15:02:11.000Z",
  updated_at: "2026-12-02T19:14:40.000Z",
};

describe("EMPTY_FORM_VALUES", () => {
  it("starts blank with the Inquiry status, and is not yet valid", () => {
    expect(EMPTY_FORM_VALUES.status).toBe("inquiry");
    expect(EMPTY_FORM_VALUES.first_name).toBe("");
    expect(patientInputSchema.safeParse(EMPTY_FORM_VALUES).success).toBe(false);
  });
});

describe("toFormValues", () => {
  it("turns null optional fields into empty strings and keeps only form fields", () => {
    expect(toFormValues(patient)).toEqual({ ...input, middle_name: "", address_line2: "" });
  });

  it("produces values the schema parses back to the same patient fields", () => {
    expect(patientInputSchema.parse(toFormValues(patient))).toEqual(input);
  });
});

describe("buildPatientPatch", () => {
  it("includes only the dirty fields plus the version", () => {
    const values: PatientInput = { ...input, city: "Salem", middle_name: null };
    expect(buildPatientPatch({ city: true, middle_name: true }, values, 3)).toEqual({
      version: 3,
      city: "Salem",
      middle_name: null,
    });
  });

  it("ignores fields marked as not dirty", () => {
    expect(buildPatientPatch({ city: false, state: true }, input, 3)).toEqual({
      version: 3,
      state: "OR",
    });
  });

  it("returns only the version when nothing is dirty", () => {
    expect(buildPatientPatch({}, input, 3)).toEqual({ version: 3 });
  });
});

describe("applyServerErrors", () => {
  it("sets each field message from a validation response", () => {
    const setError = vi.fn();
    const error = new ApiError(400, {
      error: "validation",
      fields: { zip_code: "Enter a 5-digit ZIP code", last_name: "Last name is required" },
    });

    expect(applyServerErrors(setError, error)).toBe(true);
    expect(setError).toHaveBeenCalledWith("zip_code", {
      type: "server",
      message: "Enter a 5-digit ZIP code",
    });
    expect(setError).toHaveBeenCalledWith("last_name", {
      type: "server",
      message: "Last name is required",
    });
  });

  it("skips fields the form does not have", () => {
    const setError = vi.fn();
    const error = new ApiError(400, { error: "validation", fields: { version: "Invalid input" } });

    expect(applyServerErrors(setError, error)).toBe(false);
    expect(setError).not.toHaveBeenCalled();
  });

  it("leaves other errors alone", () => {
    const setError = vi.fn();
    expect(applyServerErrors(setError, new ApiError(500, { error: "internal" }))).toBe(false);
    expect(applyServerErrors(setError, new Error("offline"))).toBe(false);
    expect(setError).not.toHaveBeenCalled();
  });
});
