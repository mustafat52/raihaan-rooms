import { diffDays, isValidDate } from "./time";
import type { CalendarEvent } from "./types";

export type CalendarEventInput = {
  id?: string;
  title: string;
  /** Inclusive first date, YYYY-MM-DD. */
  startDate: string;
  /** Inclusive last date, YYYY-MM-DD. Same as startDate for a single-day event. */
  endDate: string;
  location: string;
  note: string;
};

export type CalendarEventValidation =
  | { ok: true; value: Required<Omit<CalendarEventInput, "id">> }
  | { ok: false; error: string };

const clean = (value: unknown) => String(value ?? "").trim();

/** Shared client/server validation for the owner's custom calendar events. */
export function validateCalendarEvent(input: CalendarEventInput): CalendarEventValidation {
  const title = clean(input.title);
  if (title.length < 2) return { ok: false, error: "Give the event a title." };
  if (title.length > 100) return { ok: false, error: "Keep the event title to 100 characters or fewer." };

  const startDate = clean(input.startDate);
  const endDate = clean(input.endDate);
  if (!isValidDate(startDate) || !isValidDate(endDate)) {
    return { ok: false, error: "Choose real start and end dates." };
  }
  if (endDate < startDate) return { ok: false, error: "The end date cannot be before the start date." };
  if (diffDays(startDate, endDate) > 365) {
    return { ok: false, error: "An event can cover at most 366 days. Split longer events into two." };
  }

  const location = clean(input.location);
  if (location.length > 100) return { ok: false, error: "Keep the location to 100 characters or fewer." };
  const note = clean(input.note);
  if (note.length > 500) return { ok: false, error: "Keep the note to 500 characters or fewer." };

  return { ok: true, value: { title, startDate, endDate, location, note } };
}

/** True when an inclusive single-day or multi-day event covers a date. */
export function calendarEventCovers(event: Pick<CalendarEvent, "startDate" | "endDate">, isoDate: string): boolean {
  return event.startDate <= isoDate && isoDate <= event.endDate;
}

export function calendarEventsOn(events: CalendarEvent[], isoDate: string): CalendarEvent[] {
  return events
    .filter((event) => calendarEventCovers(event, isoDate))
    .sort((a, b) => a.startDate.localeCompare(b.startDate) || a.title.localeCompare(b.title));
}

/** Current/upcoming first by start date; past events after them, most recent first. */
export function sortCalendarEvents(events: CalendarEvent[], today: string): CalendarEvent[] {
  return [...events].sort((a, b) => {
    const aPast = a.endDate < today;
    const bPast = b.endDate < today;
    if (aPast !== bPast) return aPast ? 1 : -1;
    return aPast
      ? b.endDate.localeCompare(a.endDate) || b.startDate.localeCompare(a.startDate)
      : a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate) || a.title.localeCompare(b.title);
  });
}
