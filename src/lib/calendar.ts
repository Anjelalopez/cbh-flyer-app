// Date math for the Flyer Calendar: given a repeating (month, day) event, or
// a floating holiday rule (e.g. "3rd Monday of January"), find every
// occurrence that falls within a date range. All dates are treated as plain
// calendar dates (no timezone math) since these are yearly-recurring events.

export interface CalendarOccurrence {
  date: string; // YYYY-MM-DD
}

/** Next occurrence(s) of a fixed month/day within [from, from+days]. */
export function occurrencesOfMonthDay(month: number, day: number, from: Date, days: number): string[] {
  const results: string[] = [];
  const startYear = from.getFullYear();
  for (const year of [startYear, startYear + 1]) {
    const d = new Date(Date.UTC(year, month - 1, day));
    if (isWithinRange(d, from, days)) {
      results.push(toISODate(d));
    }
  }
  return results;
}

/** The Nth (1-indexed) given weekday (0=Sun..6=Sat) of a month/year, e.g. 3rd Monday of January. */
function nthWeekdayOfMonth(year: number, month: number, weekday: number, n: number): Date {
  const first = new Date(Date.UTC(year, month - 1, 1));
  const firstWeekday = first.getUTCDay();
  const offset = (weekday - firstWeekday + 7) % 7;
  const day = 1 + offset + (n - 1) * 7;
  return new Date(Date.UTC(year, month - 1, day));
}

/** The last given weekday (0=Sun..6=Sat) of a month/year, e.g. last Monday of May. */
function lastWeekdayOfMonth(year: number, month: number, weekday: number): Date {
  const lastDay = new Date(Date.UTC(year, month, 0)); // day 0 of next month = last day of this month
  const lastWeekday = lastDay.getUTCDay();
  const offset = (lastWeekday - weekday + 7) % 7;
  lastDay.setUTCDate(lastDay.getUTCDate() - offset);
  return lastDay;
}

export interface FloatingHoliday {
  name: string;
  month: number;
  weekday: number; // 0=Sun..6=Sat
  nth: number | "last";
}

export const FLOATING_HOLIDAYS: FloatingHoliday[] = [
  { name: "Martin Luther King Jr. Day", month: 1, weekday: 1, nth: 3 },
  { name: "Memorial Day", month: 5, weekday: 1, nth: "last" },
  { name: "Labor Day", month: 9, weekday: 1, nth: 1 },
  { name: "Thanksgiving", month: 11, weekday: 4, nth: 4 },
];

export function occurrencesOfFloatingHoliday(h: FloatingHoliday, from: Date, days: number): string[] {
  const results: string[] = [];
  const startYear = from.getFullYear();
  for (const year of [startYear, startYear + 1]) {
    const d = h.nth === "last" ? lastWeekdayOfMonth(year, h.month, h.weekday) : nthWeekdayOfMonth(year, h.month, h.weekday, h.nth);
    if (isWithinRange(d, from, days)) {
      results.push(toISODate(d));
    }
  }
  return results;
}

function isWithinRange(d: Date, from: Date, days: number): boolean {
  const fromMid = new Date(Date.UTC(from.getFullYear(), from.getMonth(), from.getDate()));
  const toMid = new Date(fromMid);
  toMid.setUTCDate(toMid.getUTCDate() + days);
  return d.getTime() >= fromMid.getTime() && d.getTime() <= toMid.getTime();
}

function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}
