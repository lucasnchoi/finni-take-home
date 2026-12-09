export type NameParts = {
  first_name: string;
  middle_name: string | null;
  last_name: string;
};

const MS_PER_DAY = 86_400_000;

const dateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});

const utcDateFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const dateTimeFormat = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

function dateParts(dateOfBirth: string): { year: number; month: number; day: number } {
  const [year = 0, month = 1, day = 1] = dateOfBirth.split("-").map(Number);
  return { year, month, day };
}

/** Age in whole years. Compares calendar parts, so no timezone can move the birthday. */
export function ageOn(dateOfBirth: string, today: Date = new Date()): number {
  const born = dateParts(dateOfBirth);
  const years = today.getFullYear() - born.year;
  const month = today.getMonth() + 1;
  const birthdayPassed =
    month > born.month || (month === born.month && today.getDate() >= born.day);
  // Never negative: a date can be "today" in UTC while still tomorrow for the viewer.
  return Math.max(0, birthdayPassed ? years : years - 1);
}

/** A day picked in the calendar, as YYYY-MM-DD. Uses local parts, so the day never shifts. */
export function toDateString(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

/** Today's date where the user is, as YYYY-MM-DD. */
export function todayLocal(): string {
  return toDateString(new Date());
}

/**
 * YYYY-MM-DD as a local Date, for the calendar picker only. Dates of birth are
 * still stored and sent as strings. Undefined when the text is not a real date.
 */
export function parseLocalDate(value: string): Date | undefined {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
  const { year, month, day } = dateParts(value);
  const date = new Date(year, month - 1, day);
  return toDateString(date) === value ? date : undefined;
}

/** "1988-03-14" becomes "Mar 14, 1988" in every timezone. */
export function formatDateOfBirth(dateOfBirth: string): string {
  const { year, month, day } = dateParts(dateOfBirth);
  return utcDateFormat.format(new Date(Date.UTC(year, month - 1, day)));
}

/** A timestamp as a date in the viewer's timezone, such as "Dec 2, 2026". */
export function formatDate(iso: string): string {
  return dateFormat.format(new Date(iso));
}

/** A timestamp in the viewer's timezone, such as "Dec 2, 2026, 7:14 PM". */
export function formatDateTime(iso: string): string {
  return dateTimeFormat.format(new Date(iso));
}

export function durationLabel(fromIso: string, toIso: string): string {
  const days = Math.floor((new Date(toIso).getTime() - new Date(fromIso).getTime()) / MS_PER_DAY);
  if (days < 1) return "less than a day";
  return days === 1 ? "1 day" : `${days} days`;
}

/** "Maya R. Okafor" */
export function displayName({ first_name, middle_name, last_name }: NameParts): string {
  const middleInitial = middle_name ? ` ${middle_name.charAt(0).toUpperCase()}.` : "";
  return `${first_name}${middleInitial} ${last_name}`;
}

/** "Maya Rose Okafor" */
export function fullName({ first_name, middle_name, last_name }: NameParts): string {
  return [first_name, middle_name, last_name].filter(Boolean).join(" ");
}

/** "MO" */
export function initials({ first_name, last_name }: NameParts): string {
  return `${first_name.charAt(0)}${last_name.charAt(0)}`.toUpperCase();
}
