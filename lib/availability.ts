import type { Block, Booking } from "./types";
import { addDays, datePart, fmtDate, fmtTime, timePart } from "./time";

export type Range = { start: string; end: string };

/** Every room needs two full hours of housekeeping between one guest leaving and the next arriving. */
export const HOUSEKEEPING_BUFFER_MINUTES = 120;

const minutes = (dt: string) => Date.parse(`${dt}:00Z`) / 60_000;

/** Plain overlap, used for owner locks and to tell a clash apart from a too-short housekeeping gap. */
export const overlaps = (a: Range, b: Range) => a.start < b.end && b.start < a.end;

/**
 * True when two guest stays overlap OR sit closer than the housekeeping
 * buffer in either direction. Exactly two hours apart is allowed.
 */
export function staysTooClose(a: Range, b: Range): boolean {
  if (overlaps(a, b)) return true;
  const gap = a.end <= b.start ? minutes(b.start) - minutes(a.end) : minutes(a.start) - minutes(b.end);
  return gap < HOUSEKEEPING_BUFFER_MINUTES;
}

export const addMinutes = (dt: string, amount: number) =>
  new Date(Date.parse(`${dt}:00Z`) + amount * 60_000).toISOString().slice(0, 16);

export type Conflict = {
  kind: "booking" | "block";
  id: string;
  label: string;
  start: string;
  end: string;
  /** "buffer" means the stays do not overlap, but housekeeping would get less than two hours. */
  reason: "overlap" | "buffer";
  /** For a buffer clash after the other guest: the first arrival time that works. */
  earliestArrival?: string;
  /** For a buffer clash before the other guest: the last checkout time that works. */
  latestCheckout?: string;
};

/**
 * Only confirmed bookings and the owner's locks stop a room being booked.
 * Requests do not. The housekeeping buffer applies between guest bookings
 * only; an owner lock simply cannot overlap a booking.
 */
export function findConflicts(
  roomId: string,
  range: Range,
  bookings: Booking[],
  blocks: Block[],
  ignoreBookingId?: string,
  options: { housekeepingBuffer?: boolean } = {},
): Conflict[] {
  const buffer = options.housekeepingBuffer !== false;
  const out: Conflict[] = [];
  for (const b of bookings) {
    if (b.status !== "confirmed" || b.id === ignoreBookingId) continue;
    if (!b.rooms.some((r) => r.roomId === roomId)) continue;
    if (overlaps(range, b)) {
      out.push({ kind: "booking", id: b.id, label: b.name, start: b.start, end: b.end, reason: "overlap" });
    } else if (buffer && staysTooClose(range, b)) {
      out.push({
        kind: "booking",
        id: b.id,
        label: b.name,
        start: b.start,
        end: b.end,
        reason: "buffer",
        ...(b.end <= range.start
          ? { earliestArrival: addMinutes(b.end, HOUSEKEEPING_BUFFER_MINUTES) }
          : { latestCheckout: addMinutes(b.start, -HOUSEKEEPING_BUFFER_MINUTES) }),
      });
    }
  }
  for (const k of blocks) {
    if (!k.roomIds.includes(roomId)) continue;
    if (overlaps(range, k)) {
      out.push({ kind: "block", id: k.id, label: k.reason || "Locked", start: k.start, end: k.end, reason: "overlap" });
    }
  }
  return out;
}

export type DayStatus =
  | { kind: "free" }
  | { kind: "partial" }
  | { kind: "booked"; booking: Booking }
  | { kind: "blocked"; block: Block };

/** What a room looks like for the night starting on `date`. "partial" means busy, or in housekeeping turnaround, for part of that day. */
export function dayStatus(roomId: string, date: string, bookings: Booking[], blocks: Block[]): DayStatus {
  for (const b of bookings) {
    if (b.status !== "confirmed" || !b.rooms.some((r) => r.roomId === roomId)) continue;
    if (datePart(b.start) <= date && date < datePart(b.end)) return { kind: "booked", booking: b };
  }
  for (const k of blocks) {
    if (!k.roomIds.includes(roomId)) continue;
    if (datePart(k.start) <= date && date < datePart(k.end)) return { kind: "blocked", block: k };
  }
  const day = { start: `${date}T00:00`, end: `${addDays(date, 1)}T00:00` };
  const touched =
    bookings.some(
      (b) =>
        b.status === "confirmed" &&
        b.rooms.some((r) => r.roomId === roomId) &&
        // The two housekeeping hours on either side of a stay count as busy on the calendar too.
        overlaps(day, { start: addMinutes(b.start, -HOUSEKEEPING_BUFFER_MINUTES), end: addMinutes(b.end, HOUSEKEEPING_BUFFER_MINUTES) }),
    ) || blocks.some((k) => k.roomIds.includes(roomId) && overlaps(day, k));
  return touched ? { kind: "partial" } : { kind: "free" };
}


/* ------------------------------------------------------------------ */
/* Transit (daytime, few-hours) room recommendations                   */
/* ------------------------------------------------------------------ */

/** The room facts the recommender needs. AdminRoom satisfies this. */
export type TransitRoom = {
  id: string;
  name: string;
  floor: string;
  typeLabel: string;
  sleeps: number;
  active: boolean;
};

export type TransitSuggestion = {
  room: TransitRoom;
  /** 1 = best. */
  rank: number;
  fitsParty: boolean;
  /** Plain-English lines: capacity fit, then the surrounding free window. */
  reasons: string[];
  needsCleaning: boolean;
  /** Previous guest's checkout and when the room is ready again (checkout + 2h). */
  previous?: { label: string; checkout: string; readyAt: string };
  /** Next guest's arrival and the latest this transit guest may leave (arrival - 2h). */
  next?: { label: string; arrival: string; leaveBy: string };
};

export type TransitAlternative = {
  room: TransitRoom;
  fitsParty: boolean;
  /** Why this room cannot take the requested hours. */
  reason: string;
  /** What shift would make it work, when one exists. */
  shift?: string;
};

export type TransitRecommendations = {
  suggestions: TransitSuggestion[];
  /** Only populated when no room is eligible: nearest options and why not. */
  alternatives: TransitAlternative[];
};

/** A pending, roomless, same-day request is a transit stay waiting for allotment. */
export function isTransitRequest(b: Pick<Booking, "status" | "rooms" | "start" | "end">): boolean {
  return b.status === "pending" && b.rooms.length === 0 && datePart(b.start) === datePart(b.end) && b.end > b.start;
}

/**
 * Requests the owner still has to allot a room for, so the system suggests
 * ranked rooms: transit (few-hours) requests, and simple-form requests of
 * any length — those guests never choose a room themselves.
 */
export function needsRoomSuggestions(
  b: Pick<Booking, "status" | "rooms" | "start" | "end" | "source">,
): boolean {
  if (b.status !== "pending" || b.rooms.length > 0 || b.end <= b.start) return false;
  return datePart(b.start) === datePart(b.end) || b.source === "simple";
}

/** Simple-form needs that should push ground-floor rooms up the suggestions. */
export const prefersGroundFloor = (b: Pick<Booking, "needs">): boolean =>
  Boolean(b.needs?.some((n) => n === "Ground floor" || n === "Wheelchair friendly"));

const FLOOR_RANK: Record<string, number> = {
  "Ground floor": 0,
  "1st floor": 1,
  "2nd floor": 2,
  "3rd floor": 3,
  "4th floor": 4,
  "5th floor": 5,
};
const floorRank = (floor: string) => FLOOR_RANK[floor] ?? 6;

const when = (dt: string, sameDate: string) =>
  datePart(dt) === sameDate ? fmtTime(timePart(dt)) : `${fmtDate(datePart(dt), "day")} ${fmtTime(timePart(dt))}`;

/**
 * Rank free rooms for a few-hours transit stay.
 *
 * Order: (1) capacity fit — smallest room that sleeps the party, so larger
 * rooms stay free; if nothing sleeps the party, largest first with a warning.
 * (2) Tightest usable surrounding gap (best-fit), so a room that is free all
 * day remains available for an overnight guest. (3) Ready before
 * needs-cleaning, lower floor, then the room list order.
 *
 * Eligibility is the same rule as confirming: active room, no confirmed
 * booking within the 2-hour housekeeping buffer on either side, and no
 * owner-lock overlap. When nothing is eligible, returns the nearest
 * alternatives with the reason and the shift that would work.
 */
export function recommendTransitRooms(input: {
  rooms: TransitRoom[];
  bookings: Booking[];
  blocks: Block[];
  range: Range;
  partySize: number;
  ignoreBookingId?: string;
  roomStatuses?: Record<string, "ready" | "needs-cleaning">;
  /** Simple-form guest asked for ground floor / wheelchair friendly. */
  preferGroundFloor?: boolean;
}): TransitRecommendations {
  const { rooms, bookings, blocks, range, ignoreBookingId } = input;
  const party = Math.max(1, Math.floor(input.partySize) || 1);
  const date = datePart(range.start);
  const confirmed = bookings.filter((b) => b.status === "confirmed" && b.id !== ignoreBookingId);

  type Scored = {
    suggestion: Omit<TransitSuggestion, "rank">;
    capacityKey: number;
    gapMinutes: number;
    order: number;
  };
  const eligible: Scored[] = [];
  const blocked: { alt: TransitAlternative; bufferOnly: boolean; shiftMinutes: number; order: number }[] = [];

  rooms.forEach((room, order) => {
    if (!room.active) return;
    const fitsParty = room.sleeps >= party;
    const conflicts = findConflicts(room.id, range, bookings, blocks, ignoreBookingId);

    if (conflicts.length > 0) {
      const bufferOnly = conflicts.every((c) => c.reason === "buffer");
      let reason: string;
      let shift: string | undefined;
      let shiftMinutes = Number.POSITIVE_INFINITY;
      if (bufferOnly) {
        const parts: string[] = [];
        const shifts: string[] = [];
        for (const c of conflicts) {
          if (c.earliestArrival) {
            parts.push(`previous guest leaves ${when(c.end, date)} — housekeeping needs until ${when(c.earliestArrival, date)}`);
            shifts.push(`arrive from ${when(c.earliestArrival, date)}`);
            shiftMinutes = Math.min(shiftMinutes, minutes(c.earliestArrival) - minutes(range.start));
          }
          if (c.latestCheckout) {
            parts.push(`next guest arrives ${when(c.start, date)} — housekeeping needs from ${when(c.latestCheckout, date)}`);
            shifts.push(`leave by ${when(c.latestCheckout, date)}`);
            shiftMinutes = Math.min(shiftMinutes, minutes(range.end) - minutes(c.latestCheckout));
          }
        }
        reason = `Too close to another booking: ${parts.join("; ")}.`;
        shift = `Would work if the guest could ${shifts.join(" and ")}.`;
      } else {
        const c = conflicts[0];
        const readyAt = c.kind === "booking" ? addMinutes(c.end, HOUSEKEEPING_BUFFER_MINUTES) : c.end;
        reason =
          c.kind === "block"
            ? `Locked (${c.label}) until ${when(c.end, date)}.`
            : `Occupied by ${c.label} until ${when(c.end, date)}; ready again ${when(readyAt, date)} after housekeeping.`;
        shift = `Free from ${when(readyAt, date)}.`;
        shiftMinutes = Math.max(0, minutes(readyAt) - minutes(range.start));
      }
      blocked.push({ alt: { room, fitsParty, reason, shift }, bufferOnly, shiftMinutes, order });
      return;
    }

    // Surrounding occupancy: latest thing ending before, earliest starting after.
    let previous: TransitSuggestion["previous"];
    let prevReady = "";
    for (const b of confirmed) {
      if (!b.rooms.some((r) => r.roomId === room.id) || b.end > range.start) continue;
      const readyAt = addMinutes(b.end, HOUSEKEEPING_BUFFER_MINUTES);
      if (!prevReady || readyAt > prevReady) {
        prevReady = readyAt;
        previous = { label: b.name, checkout: b.end, readyAt };
      }
    }
    for (const k of blocks) {
      if (!k.roomIds.includes(room.id) || k.end > range.start) continue;
      if (!prevReady || k.end > prevReady) {
        prevReady = k.end;
        previous = { label: k.reason || "Locked", checkout: k.end, readyAt: k.end };
      }
    }

    let next: TransitSuggestion["next"];
    let nextLimit = "";
    for (const b of confirmed) {
      if (!b.rooms.some((r) => r.roomId === room.id) || b.start < range.end) continue;
      const leaveBy = addMinutes(b.start, -HOUSEKEEPING_BUFFER_MINUTES);
      if (!nextLimit || leaveBy < nextLimit) {
        nextLimit = leaveBy;
        next = { label: b.name, arrival: b.start, leaveBy };
      }
    }
    for (const k of blocks) {
      if (!k.roomIds.includes(room.id) || k.start < range.end) continue;
      if (!nextLimit || k.start < nextLimit) {
        nextLimit = k.start;
        next = { label: k.reason || "Locked", arrival: k.start, leaveBy: k.start };
      }
    }

    // Slack around the stay (how tightly it slots between neighbours),
    // each side capped so "free for days" ranks last. Works the same for a
    // few-hours transit stay and a multi-night simple-form request.
    const slackBefore = prevReady
      ? Math.min(minutes(range.start) - minutes(prevReady), 48 * 60)
      : 48 * 60;
    const slackAfter = nextLimit
      ? Math.min(minutes(nextLimit) - minutes(range.end), 48 * 60)
      : 48 * 60;
    const gapMinutes = slackBefore + slackAfter;

    const sameDayRange = datePart(range.start) === datePart(range.end);
    const prevSameDay = previous && datePart(previous.readyAt) === date;
    const nextSameDay = next && datePart(next.arrival) === date;
    const windowReason = !sameDayRange
      ? [
          "Free for the whole stay",
          ...(prevSameDay ? [`ready from ${fmtTime(timePart(previous!.readyAt))}`] : []),
          ...(next
            ? [`next arrival ${when(next.arrival, datePart(range.end))} — leave by ${when(next.leaveBy, datePart(range.end))}`]
            : []),
        ].join(" · ")
      : !prevSameDay && !nextSameDay
        ? "Free all day"
        : prevSameDay && nextSameDay
          ? `Ready from ${fmtTime(timePart(previous!.readyAt))} · next arrival ${fmtTime(timePart(next!.arrival))} — leave by ${fmtTime(timePart(next!.leaveBy))}`
          : prevSameDay
            ? `Ready from ${fmtTime(timePart(previous!.readyAt))} · no arrival after that today`
            : `Free until the ${fmtTime(timePart(next!.arrival))} arrival — leave by ${fmtTime(timePart(next!.leaveBy))}`;

    const needsCleaning = input.roomStatuses?.[room.id] === "needs-cleaning";
    const reasons = [
      fitsParty
        ? `Fits party of ${party}`
        : `Sleeps ${room.sleeps} · party of ${party} — smaller than the party`,
      windowReason,
      ...(input.preferGroundFloor && room.floor === "Ground floor"
        ? ["Ground floor, as requested"]
        : []),
      ...(needsCleaning ? ["Flagged needs cleaning — clean before arrival"] : []),
    ];

    eligible.push({
      suggestion: { room, fitsParty, reasons, needsCleaning, previous, next },
      // Fitting rooms: smallest sufficient first. Non-fitting: largest first.
      capacityKey: fitsParty ? room.sleeps - party : 100 + (party - room.sleeps),
      gapMinutes,
      order,
    });
  });

  eligible.sort(
    (a, b) =>
      a.capacityKey - b.capacityKey ||
      // A ground-floor / wheelchair need is a hard comfort requirement, so
      // it outranks how tightly the stay slots between neighbours.
      (input.preferGroundFloor
        ? Number(a.suggestion.room.floor !== "Ground floor") -
          Number(b.suggestion.room.floor !== "Ground floor")
        : 0) ||
      a.gapMinutes - b.gapMinutes ||
      Number(a.suggestion.needsCleaning) - Number(b.suggestion.needsCleaning) ||
      floorRank(a.suggestion.room.floor) - floorRank(b.suggestion.room.floor) ||
      a.order - b.order,
  );

  const suggestions = eligible.map((e, i) => ({ ...e.suggestion, rank: i + 1 }));

  const alternatives =
    suggestions.length > 0
      ? []
      : blocked
          .sort(
            (a, b) =>
              Number(b.bufferOnly) - Number(a.bufferOnly) ||
              a.shiftMinutes - b.shiftMinutes ||
              Number(b.alt.fitsParty) - Number(a.alt.fitsParty) ||
              a.order - b.order,
          )
          .slice(0, 3)
          .map((b) => b.alt);

  return { suggestions, alternatives };
}

/**
 * Same ranking for any roomless request the owner must allot — transit
 * few-hours stays and simple-form requests (including overnight).
 */
export const recommendRoomsForRequest = recommendTransitRooms;
