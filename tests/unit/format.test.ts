import { afterEach, describe, expect, it } from "vitest";
import {
  ageOn,
  displayName,
  durationLabel,
  formatDateOfBirth,
  fullName,
  initials,
  parseLocalDate,
  toDateString,
} from "@/lib/format";

describe("ageOn", () => {
  const today = new Date(2026, 11, 9);

  it("does not count a birthday that falls later this year", () => {
    expect(ageOn("1988-12-25", today)).toBe(37);
  });

  it("counts a birthday that is today", () => {
    expect(ageOn("1988-12-09", today)).toBe(38);
  });

  it("counts a birthday earlier this year", () => {
    expect(ageOn("1988-03-14", today)).toBe(38);
  });

  it("handles a 29 February birthday in a non-leap year", () => {
    expect(ageOn("2000-02-29", new Date(2027, 1, 28))).toBe(26);
    expect(ageOn("2000-02-29", new Date(2027, 2, 1))).toBe(27);
  });

  it("is never negative, even for a date just ahead of the local day", () => {
    expect(ageOn("2026-12-10", today)).toBe(0);
  });

  it("is 0 for someone born today", () => {
    expect(ageOn("2026-12-09", today)).toBe(0);
  });
});

describe("formatDateOfBirth", () => {
  const originalTz = process.env.TZ;

  afterEach(() => {
    process.env.TZ = originalTz;
  });

  it("formats as short month, day, year", () => {
    expect(formatDateOfBirth("1988-03-14")).toBe("Mar 14, 1988");
    expect(formatDateOfBirth("2000-01-01")).toBe("Jan 1, 2000");
  });

  it.each(["Pacific/Kiritimati", "Pacific/Pago_Pago", "America/Los_Angeles"])(
    "does not shift the day in %s",
    (timeZone) => {
      process.env.TZ = timeZone;
      expect(formatDateOfBirth("1988-03-14")).toBe("Mar 14, 1988");
    },
  );
});

describe("durationLabel", () => {
  it("describes whole days between two timestamps", () => {
    expect(durationLabel("2026-11-01T00:00:00Z", "2026-11-01T05:00:00Z")).toBe("less than a day");
    expect(durationLabel("2026-11-01T00:00:00Z", "2026-11-02T00:00:00Z")).toBe("1 day");
    expect(durationLabel("2026-11-01T00:00:00Z", "2026-11-15T12:00:00Z")).toBe("14 days");
  });
});

describe("names", () => {
  const maya = { first_name: "Maya", middle_name: "Rose", last_name: "Okafor" };

  it("shows a middle initial in the display name", () => {
    expect(displayName(maya)).toBe("Maya R. Okafor");
    expect(displayName({ ...maya, middle_name: null })).toBe("Maya Okafor");
  });

  it("shows every part in the full name", () => {
    expect(fullName(maya)).toBe("Maya Rose Okafor");
    expect(fullName({ ...maya, middle_name: null })).toBe("Maya Okafor");
  });

  it("builds upper-case initials from first and last name", () => {
    expect(initials(maya)).toBe("MO");
    expect(initials({ first_name: "élodie", middle_name: null, last_name: "o'brien" })).toBe("ÉO");
  });
});

describe("calendar dates for the date picker", () => {
  it("parses YYYY-MM-DD into the same calendar day locally", () => {
    const date = parseLocalDate("1988-03-14");
    expect([date?.getFullYear(), date?.getMonth(), date?.getDate()]).toEqual([1988, 2, 14]);
  });

  it("returns undefined for an empty or impossible date", () => {
    expect(parseLocalDate("")).toBeUndefined();
    expect(parseLocalDate("2023-02-29")).toBeUndefined();
    expect(parseLocalDate("03/14/1988")).toBeUndefined();
  });

  it("round-trips a picked day back to the same string", () => {
    expect(toDateString(new Date(1988, 2, 14))).toBe("1988-03-14");
    expect(toDateString(new Date(2000, 0, 1, 23, 59))).toBe("2000-01-01");
    expect(toDateString(parseLocalDate("2024-02-29") ?? new Date(0))).toBe("2024-02-29");
  });
});
