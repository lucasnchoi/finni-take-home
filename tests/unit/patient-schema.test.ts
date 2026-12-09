import { afterEach, describe, expect, it, vi } from "vitest";
import {
  listParamsSchema,
  patientFormSchema,
  patientInputSchema,
  patientUpdateSchema,
} from "@/lib/patient-schema";

const valid = {
  first_name: "Maya",
  middle_name: "Rose",
  last_name: "Okafor",
  date_of_birth: "1988-03-14",
  status: "active",
  address_line1: "418 Alder Street",
  address_line2: "Apt 3B",
  city: "Portland",
  state: "OR",
  zip_code: "97205",
};

const messageFor = (input: unknown, field: string) =>
  patientInputSchema.safeParse(input).error?.issues.find((issue) => issue.path[0] === field)
    ?.message;

const utcDate = (offsetDays: number) =>
  new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);

describe("patientInputSchema", () => {
  it("accepts a valid patient and trims names", () => {
    const out = patientInputSchema.parse({ ...valid, first_name: "  Maya ", city: " Portland " });
    expect(out.first_name).toBe("Maya");
    expect(out.city).toBe("Portland");
  });

  it("turns empty optional fields into null", () => {
    const out = patientInputSchema.parse({ ...valid, middle_name: "", address_line2: "   " });
    expect(out.middle_name).toBeNull();
    expect(out.address_line2).toBeNull();
  });

  it("treats missing optional fields as null", () => {
    const out = patientInputSchema.parse({ ...valid, middle_name: undefined, address_line2: undefined });
    expect(out.middle_name).toBeNull();
    expect(out.address_line2).toBeNull();
  });

  it.each([
    ["first_name", "", "First name is required"],
    ["first_name", "   ", "First name is required"],
    ["first_name", undefined, "First name is required"],
    ["last_name", "", "Last name is required"],
    ["address_line1", "", "Address is required"],
    ["city", "", "City is required"],
    ["state", "XX", "Select a state"],
    ["state", "or", "Select a state"],
    ["state", "", "Select a state"],
    ["zip_code", "9720", "Enter a 5-digit ZIP code"],
    ["zip_code", "97205-12", "Enter a 5-digit ZIP code"],
    ["zip_code", "abcde", "Enter a 5-digit ZIP code"],
    ["date_of_birth", "", "Enter a valid date of birth"],
    ["date_of_birth", "2023-02-29", "Enter a valid date of birth"],
    ["date_of_birth", "1899-12-31", "Enter a valid date of birth"],
    ["date_of_birth", "03/14/1988", "Enter a valid date of birth"],
    ["first_name", "a".repeat(101), "Must be 100 characters or fewer"],
    ["middle_name", "a".repeat(101), "Must be 100 characters or fewer"],
    ["address_line1", "a".repeat(201), "Must be 200 characters or fewer"],
  ])("rejects %s = %j with \"%s\"", (field, value, message) => {
    expect(messageFor({ ...valid, [field]: value }, field)).toBe(message);
  });

  it("rejects tomorrow and accepts today (UTC)", () => {
    expect(messageFor({ ...valid, date_of_birth: utcDate(1) }, "date_of_birth")).toBe(
      "Enter a valid date of birth",
    );
    expect(patientInputSchema.safeParse({ ...valid, date_of_birth: utcDate(0) }).success).toBe(true);
  });

  it("accepts boundary and unusual but valid values unchanged", () => {
    const input = {
      ...valid,
      first_name: "Zoë",
      last_name: "O'Brien-Núñez",
      date_of_birth: "1900-01-01",
      state: "DC",
      zip_code: "02101",
    };
    expect(patientInputSchema.parse(input)).toEqual(input);
    expect(patientInputSchema.parse({ ...valid, zip_code: "97205-1234" }).zip_code).toBe(
      "97205-1234",
    );
    expect(patientInputSchema.parse({ ...valid, date_of_birth: "2024-02-29" }).date_of_birth).toBe(
      "2024-02-29",
    );
  });

  it("rejects an unknown status", () => {
    expect(patientInputSchema.safeParse({ ...valid, status: "paused" }).success).toBe(false);
  });
});

describe("patientUpdateSchema", () => {
  it("requires an integer version and allows any subset of fields", () => {
    expect(patientUpdateSchema.parse({ version: 2, city: "Salem" })).toEqual({
      version: 2,
      city: "Salem",
    });
    expect(patientUpdateSchema.safeParse({ city: "Salem" }).success).toBe(false);
    expect(patientUpdateSchema.safeParse({ version: 1.5 }).success).toBe(false);
  });

  it("rejects null for a required field but accepts it for an optional one", () => {
    expect(patientUpdateSchema.safeParse({ version: 1, last_name: null }).success).toBe(false);
    expect(patientUpdateSchema.parse({ version: 1, middle_name: null })).toEqual({
      version: 1,
      middle_name: null,
    });
  });

  it("keeps the field messages", () => {
    const result = patientUpdateSchema.safeParse({ version: 1, zip_code: "abc" });
    expect(result.error?.issues[0]?.message).toBe("Enter a 5-digit ZIP code");
  });
});

describe("listParamsSchema", () => {
  it("applies defaults", () => {
    expect(listParamsSchema.parse({})).toEqual({
      sort: "name",
      order: "asc",
      page: 1,
      page_size: 10,
    });
  });

  it("coerces numbers and trims the search text", () => {
    expect(listParamsSchema.parse({ page: "3", page_size: "20", q: "  oka " })).toMatchObject({
      page: 3,
      page_size: 20,
      q: "oka",
    });
  });

  it("drops an empty search", () => {
    expect(listParamsSchema.parse({ q: "   " }).q).toBeUndefined();
  });

  it.each([
    { page: "0" },
    { page: "abc" },
    { page: "1.5" },
    { page_size: "7" },
    { status: "nope" },
    { sort: "city" },
    { order: "up" },
  ])("rejects %j", (params) => {
    expect(listParamsSchema.safeParse(params).success).toBe(false);
  });
});

describe("patientFormSchema", () => {
  const originalTz = process.env.TZ;

  afterEach(() => {
    vi.useRealTimers();
    if (originalTz === undefined) delete process.env.TZ;
    else process.env.TZ = originalTz;
  });

  it("rejects a date that is tomorrow where the user is, even if it is today in UTC", () => {
    process.env.TZ = "America/Los_Angeles";
    // 6 pm on 9 December in Los Angeles is already 10 December in UTC.
    vi.useFakeTimers({ now: new Date("2026-12-10T02:00:00Z") });

    const tomorrowLocally = { ...valid, date_of_birth: "2026-12-10" };
    expect(patientInputSchema.safeParse(tomorrowLocally).success).toBe(true);

    const result = patientFormSchema.safeParse(tomorrowLocally);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]).toMatchObject({
      path: ["date_of_birth"],
      message: "Enter a valid date of birth",
    });
    expect(patientFormSchema.safeParse({ ...valid, date_of_birth: "2026-12-09" }).success).toBe(true);
  });
});
