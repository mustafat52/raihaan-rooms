// Logic tests for the booking core. Run with `npm test` — it compiles the
// pure lib modules to .test-build/ first, then runs Node's test runner.
// No extra dependencies.
import test from "node:test";
import assert from "node:assert/strict";
import { isValidDate, isValidDT, isValidMonth, addDays, diffDays } from "../.test-build/time.js";
import { ROOMS, compareRoomIds, roomFloorRank, sortByRoomId, sortRoomIds, sortRooms } from "../.test-build/rooms.js";
import { overlaps, findConflicts, staysTooClose, dayStatus, isTransitRequest, needsRoomSuggestions, recommendRoomsForRequest, recommendTransitRooms } from "../.test-build/availability.js";
import { APPROX_TIMES, buildEasyBookingRequest, easyBookingIsValid, validateEasyBooking } from "../.test-build/easy-booking.js";
import { roomBusy, roomAvailability, nightOccupied, rangeHasOccupiedNight } from "../.test-build/public-pricing.js";
import { paymentSummary, paymentLine } from "../.test-build/payments.js";
import { validateEnquiry, enquiryIsValid } from "../.test-build/enquiry-validation.js";
import { resolveLoginRole } from "../.test-build/login-role.js";
import {
  checkInStatus, isCurrentBooking, laundryReceiptText, openWifiRequest,
  validateGuestInput, validateLaundryInput, wifiGuestSnapshot,
} from "../.test-build/operations.js";
import { stayNights, quote } from "../.test-build/pricing.js";
import { fromFatemi, toFatemi } from "../.test-build/fatemi.js";
import { FATEMI_OCCASIONS, fatemiOccasionsFor, fatemiOccasionsOn } from "../.test-build/fatemi-occasions.js";
import { calendarEventCovers, calendarEventsOn, sortCalendarEvents, validateCalendarEvent } from "../.test-build/calendar-events.js";
import { monthStats } from "../.test-build/stats.js";
import {
  CONFIRMATION_PREVIEW_BOOKING, confirmationText, defaultConfirmationMessageSettings,
  replyText, validateConfirmationMessageSettings, withConfirmationMessageDefaults,
} from "../.test-build/confirmation-message.js";

test("real calendar dates only", () => {
  assert.equal(isValidDate("2026-02-28"), true);
  assert.equal(isValidDate("2026-02-31"), false);
  assert.equal(isValidDate("2026-13-01"), false);
  assert.equal(isValidDate("2026-2-3"), false);
  assert.equal(isValidDT("2026-01-05T25:00"), false);
  assert.equal(isValidDT("2026-01-05T10:60"), false);
  assert.equal(isValidDT("2026-01-05T10:30"), true);
  assert.equal(isValidMonth("2026-12"), true);
  assert.equal(isValidMonth("2026-13"), false);
  assert.equal(isValidMonth("2026-00"), false);
});

test("housekeeping buffer: exactly 2 hours is allowed, less is blocked", () => {
  // Non-standard times: there is no fixed check-in/checkout time.
  const previous = { start: "2026-01-05T04:15", end: "2026-01-07T06:40" };
  const exactlyTwoHours = { start: "2026-01-07T08:40", end: "2026-01-08T23:05" };
  const oneHour59 = { start: "2026-01-07T08:39", end: "2026-01-08T23:05" };
  const overlapping = { start: "2026-01-07T06:00", end: "2026-01-08T23:05" };
  assert.equal(overlaps(previous, exactlyTwoHours), false);
  assert.equal(staysTooClose(previous, exactlyTwoHours), false);
  assert.equal(staysTooClose(previous, oneHour59), true);
  assert.equal(staysTooClose(previous, overlapping), true);
  // Symmetric: a stay ending too close before the next arrival is blocked too.
  assert.equal(staysTooClose(oneHour59, previous), true);
  assert.equal(staysTooClose(exactlyTwoHours, previous), false);
});

const booking = (over) => ({
  id: "x", name: "Guest", phone: "", its: "", city: "", notes: "",
  start: "2026-01-05T11:00", end: "2026-01-07T10:00",
  rooms: [{ roomId: "room-1", amount: 2000 }], adults: 2, children: 0,
  advance: 0, status: "confirmed", source: "manual",
  createdAt: "", updatedAt: "", ...over,
});

test("pending and cancelled bookings never block a room", () => {
  const range = { start: "2026-01-06T11:00", end: "2026-01-08T10:00" };
  assert.equal(findConflicts("room-1", range, [booking({ status: "pending" })], []).length, 0);
  assert.equal(findConflicts("room-1", range, [booking({ status: "cancelled" })], []).length, 0);
  assert.equal(findConflicts("room-1", range, [booking({})], []).length, 1);
  assert.equal(findConflicts("room-2", range, [booking({})], []).length, 0);
});

test("nights and pricing", () => {
  assert.deepEqual(stayNights("2026-01-05T11:00", "2026-01-07T10:00"), ["2026-01-05", "2026-01-06"]);
  const q = quote("room-1", "2026-01-05T11:00", "2026-01-07T10:00", 1000, []);
  assert.equal(q.total, 2000);
  const unpriced = quote("room-1", "2026-01-05T11:00", "2026-01-07T10:00", null, []);
  assert.equal(unpriced.total, null);
});

test("daytime visit is not a booked night in stats", () => {
  const rooms = [{ id: "room-1", name: "Room 1", active: true }];
  const daytime = booking({ start: "2026-01-10T09:00", end: "2026-01-10T17:00" });
  const s = monthStats("2026-01", [daytime], rooms);
  assert.equal(s.nights, 0);
  assert.ok(s.occupancy <= 100);
});

test("date arithmetic", () => {
  assert.equal(addDays("2026-01-31", 1), "2026-02-01");
  assert.equal(diffDays("2026-01-05", "2026-01-07"), 2);
});

test("housekeeping buffer conflicts are explained and room-specific", () => {
  const existing = booking({ id: "old", start: "2026-01-05T04:15", end: "2026-01-07T06:40" });
  const tooEarly = { start: "2026-01-07T08:39", end: "2026-01-08T23:05" };
  const hit = findConflicts("room-1", tooEarly, [existing], [])[0];
  assert.equal(hit.reason, "buffer");
  assert.equal(hit.earliestArrival, "2026-01-07T08:40");
  assert.equal(findConflicts("room-1", { start: "2026-01-07T08:40", end: "2026-01-08T23:05" }, [existing], []).length, 0);
  assert.equal(findConflicts("room-2", tooEarly, [existing], []).length, 0);
  assert.equal(findConflicts("room-1", tooEarly, [booking({ ...existing, status: "pending" })], []).length, 0);

  const next = booking({ id: "next", start: "2026-01-09T21:20", end: "2026-01-10T05:10" });
  const leavesTooLate = { start: "2026-01-08T03:45", end: "2026-01-09T19:21" };
  const reverse = findConflicts("room-1", leavesTooLate, [next], [])[0];
  assert.equal(reverse.reason, "buffer");
  assert.equal(reverse.latestCheckout, "2026-01-09T19:20");
  assert.equal(findConflicts("room-1", { start: "2026-01-08T03:45", end: "2026-01-09T19:20" }, [next], []).length, 0);

  // Owner locks do not gain a housekeeping buffer.
  const lock = { id: "lock", roomIds: ["room-1"], start: "2026-01-07T08:00", end: "2026-01-07T09:00", reason: "Repair", createdAt: "" };
  assert.equal(findConflicts("room-1", tooEarly, [], [lock]).length, 1); // overlaps the lock itself
  const afterLock = { start: "2026-01-07T09:00", end: "2026-01-08T23:05" };
  assert.equal(findConflicts("room-1", afterLock, [], [lock]).length, 0);
});

test("payment summary never double-counts the legacy advance", () => {
  const b = booking({ advance: 500, rooms: [{ roomId: "room-1", amount: 2000 }] });
  const entries = [
    { id: "p1", bookingId: "x", amount: 700, date: "2026-01-06", method: "UPI", note: "", createdAt: "", updatedAt: "" },
    { id: "p2", bookingId: "other", amount: 9999, date: "2026-01-06", method: "Cash", note: "", createdAt: "", updatedAt: "" },
  ];
  assert.deepEqual(paymentSummary(b, entries), { total: 2000, received: 1200, balance: 800, status: "part-paid" });
  assert.equal(paymentSummary({ ...b, advance: 0 }, []).status, "due");
  assert.equal(paymentSummary(b, [{ ...entries[0], amount: 1500 }]).status, "paid");
  const unpriced = booking({ rooms: [{ roomId: "room-1", amount: null }] });
  assert.deepEqual(paymentSummary(unpriced, []), { total: null, received: 0, balance: null, status: "unpriced" });
});

test("public availability never invents standard times", () => {
  const busy = [{ roomId: "room-1", start: "2026-01-05T04:15", end: "2026-01-07T06:40", kind: "booking" }];
  // Blank times: not falsely busy, and not claimed free either.
  assert.equal(roomBusy(busy, "room-1", "2026-01-07", "2026-01-08"), false);
  assert.equal(roomAvailability(busy, "room-1", "2026-01-07", "2026-01-08"), "unknown");
  // Exact times around the 06:40 checkout: 08:39 blocked, 08:40 allowed.
  assert.equal(roomAvailability(busy, "room-1", "2026-01-07", "2026-01-08", "08:39", "23:05"), "busy");
  assert.equal(roomAvailability(busy, "room-1", "2026-01-07", "2026-01-08", "08:40", "23:05"), "free");
  // Reverse direction: leaving 19:21 before a 21:20 arrival is too close; 19:20 is fine.
  const nextBusy = [{ roomId: "room-1", start: "2026-01-09T21:20", end: "2026-01-10T05:10", kind: "booking" }];
  assert.equal(roomAvailability(nextBusy, "room-1", "2026-01-08", "2026-01-09", "03:45", "19:21"), "busy");
  assert.equal(roomAvailability(nextBusy, "room-1", "2026-01-08", "2026-01-09", "03:45", "19:20"), "free");
  // Date-only nights: a morning departure does not occupy that night; a stay spanning it does.
  assert.equal(nightOccupied(busy, "room-1", "2026-01-06"), true);
  assert.equal(nightOccupied(busy, "room-1", "2026-01-07"), false);
  assert.equal(rangeHasOccupiedNight(busy, "room-1", "2026-01-07", "2026-01-08"), false);
  assert.equal(rangeHasOccupiedNight(busy, "room-1", "2026-01-06", "2026-01-08"), true);
  assert.equal(roomAvailability(busy, "room-1", "2026-01-06", "2026-01-08"), "busy");
});

test("calendar day status shows housekeeping turnaround on both sides", () => {
  const b = booking({ start: "2026-01-09T01:00", end: "2026-01-10T06:40" });
  assert.equal(dayStatus("room-1", "2026-01-08", [b], []).kind, "partial");
  assert.equal(dayStatus("room-1", "2026-01-09", [b], []).kind, "booked");
  assert.equal(dayStatus("room-1", "2026-01-10", [b], []).kind, "partial");
});


/* Transit room recommendations */

const troom = (over) => ({
  id: "r", name: "Room R", floor: "3rd floor", typeLabel: "Single Room",
  sleeps: 2, active: true, ...over,
});
const transitRange = { start: "2026-02-10T10:00", end: "2026-02-10T14:00" };

test("transit detection: pending, roomless, same-day only", () => {
  assert.equal(isTransitRequest(booking({ status: "pending", rooms: [], start: "2026-02-10T10:00", end: "2026-02-10T14:00" })), true);
  assert.equal(isTransitRequest(booking({ status: "pending", rooms: [{ roomId: "room-1", amount: null }], start: "2026-02-10T10:00", end: "2026-02-10T14:00" })), false);
  assert.equal(isTransitRequest(booking({ status: "pending", rooms: [], start: "2026-02-10T10:00", end: "2026-02-11T10:00" })), false);
  assert.equal(isTransitRequest(booking({ status: "confirmed", rooms: [], start: "2026-02-10T10:00", end: "2026-02-10T14:00" })), false);
});

test("transit ranking: smallest room that fits the party first", () => {
  const rooms = [
    troom({ id: "big", name: "Room Big", sleeps: 6, floor: "Ground floor" }),
    troom({ id: "mid", name: "Room Mid", sleeps: 4 }),
    troom({ id: "small", name: "Room Small", sleeps: 2, floor: "5th floor" }),
  ];
  const rec = recommendTransitRooms({ rooms, bookings: [], blocks: [], range: transitRange, partySize: 2 });
  assert.deepEqual(rec.suggestions.map((x) => x.room.id), ["small", "mid", "big"]);
  assert.equal(rec.suggestions[0].rank, 1);
  assert.match(rec.suggestions[0].reasons.join(" "), /Fits party of 2/);
  assert.match(rec.suggestions[0].reasons.join(" "), /Free all day/);
});

test("transit ranking: tight surrounding gap beats free-all-day room", () => {
  const rooms = [troom({ id: "open", name: "Room Open" }), troom({ id: "snug", name: "Room Snug" })];
  // Snug: previous guest out 07:40 (ready 09:40), next arrival 18:30 (leave by 16:30).
  const bookings = [
    booking({ id: "p", start: "2026-02-09T20:00", end: "2026-02-10T07:40", rooms: [{ roomId: "snug", amount: 1000 }] }),
    booking({ id: "n", start: "2026-02-10T18:30", end: "2026-02-11T09:00", rooms: [{ roomId: "snug", amount: 1000 }] }),
  ];
  const rec = recommendTransitRooms({ rooms, bookings, blocks: [], range: transitRange, partySize: 2 });
  assert.deepEqual(rec.suggestions.map((x) => x.room.id), ["snug", "open"]);
  assert.match(rec.suggestions[0].reasons.join(" "), /Ready from 9:40 am/);
  assert.match(rec.suggestions[0].reasons.join(" "), /next arrival 6:30 pm/);
  assert.equal(rec.suggestions[0].previous.readyAt, "2026-02-10T09:40");
  assert.equal(rec.suggestions[0].next.leaveBy, "2026-02-10T16:30");
});

test("transit eligibility: 2h buffer both directions, exactly 2h allowed, locks and inactive excluded", () => {
  const rooms = [
    troom({ id: "exact", name: "Room Exact" }),
    troom({ id: "close", name: "Room Close" }),
    troom({ id: "locked", name: "Room Locked" }),
    troom({ id: "off", name: "Room Off", active: false }),
  ];
  const bookings = [
    // Exact: out 08:00 -> ready 10:00 = transit start; next in 16:00 -> leave by 14:00 = transit end.
    booking({ id: "a", start: "2026-02-09T20:00", end: "2026-02-10T08:00", rooms: [{ roomId: "exact", amount: 1 }] }),
    booking({ id: "b", start: "2026-02-10T16:00", end: "2026-02-11T09:00", rooms: [{ roomId: "exact", amount: 1 }] }),
    // Close: out 08:01 -> ready 10:01, one minute too late.
    booking({ id: "c", start: "2026-02-09T20:00", end: "2026-02-10T08:01", rooms: [{ roomId: "close", amount: 1 }] }),
  ];
  const blocks = [{ id: "k", roomIds: ["locked"], start: "2026-02-10T12:00", end: "2026-02-10T13:00", reason: "Painting", createdAt: "" }];
  const rec = recommendTransitRooms({ rooms, bookings, blocks, range: transitRange, partySize: 2 });
  assert.deepEqual(rec.suggestions.map((x) => x.room.id), ["exact"]);
});

test("transit ranking: party larger than every room still shows largest with warning", () => {
  const rooms = [troom({ id: "s", sleeps: 2 }), troom({ id: "l", sleeps: 4 }), troom({ id: "m", sleeps: 3 })];
  const rec = recommendTransitRooms({ rooms, bookings: [], blocks: [], range: transitRange, partySize: 7 });
  assert.deepEqual(rec.suggestions.map((x) => x.room.id), ["l", "m", "s"]);
  assert.equal(rec.suggestions[0].fitsParty, false);
  assert.match(rec.suggestions[0].reasons.join(" "), /smaller than the party/);
});

test("transit: no eligible room returns nearest alternatives with shifts", () => {
  const rooms = [troom({ id: "buf", name: "Room Buf" }), troom({ id: "occ", name: "Room Occ" })];
  const bookings = [
    // Buffer-only: out 08:30 -> ready 10:30, transit wants 10:00.
    booking({ id: "a", start: "2026-02-09T20:00", end: "2026-02-10T08:30", rooms: [{ roomId: "buf", amount: 1 }] }),
    // Occupied through the transit hours.
    booking({ id: "b", name: "In House Guest", start: "2026-02-10T09:00", end: "2026-02-10T15:00", rooms: [{ roomId: "occ", amount: 1 }] }),
  ];
  const rec = recommendTransitRooms({ rooms, bookings, blocks: [], range: transitRange, partySize: 2 });
  assert.equal(rec.suggestions.length, 0);
  assert.equal(rec.alternatives[0].room.id, "buf");
  assert.match(rec.alternatives[0].shift, /arrive from 10:30 am/);
  assert.match(rec.alternatives[1].reason, /Occupied by In House Guest/);
  assert.match(rec.alternatives[1].shift, /Free from 5:00 pm/);
});

test("transit ranking: ready room beats needs-cleaning at equal fit and gap", () => {
  const rooms = [troom({ id: "dirty", floor: "Ground floor" }), troom({ id: "clean", floor: "5th floor" })];
  const rec = recommendTransitRooms({
    rooms, bookings: [], blocks: [], range: transitRange, partySize: 2,
    roomStatuses: { dirty: "needs-cleaning" },
  });
  assert.deepEqual(rec.suggestions.map((x) => x.room.id), ["clean", "dirty"]);
  assert.match(rec.suggestions[1].reasons.join(" "), /needs cleaning/);
});

test("staff payment line: paid, part-paid, due and unpriced", () => {
  const paid = booking({ rooms: [{ roomId: "room-1", amount: 9000 }], advance: 4000 });
  const entry = { id: "p1", bookingId: "x", amount: 5000, date: "2026-01-06", method: "UPI", note: "", createdAt: "", updatedAt: "" };
  assert.equal(paymentLine(paymentSummary(paid, [entry])), "Paid in full · ₹9,000");
  assert.equal(
    paymentLine(paymentSummary(paid, [])),
    "Given for ₹9,000 · Received ₹4,000 · Balance ₹5,000",
  );
  assert.equal(
    paymentLine(paymentSummary({ ...paid, advance: 0 }, [])),
    "Given for ₹9,000 · Received ₹0 · Balance ₹9,000",
  );
  // Any unpriced room: never present a partial total as the full bill.
  const partly = booking({ advance: 1000, rooms: [{ roomId: "a", amount: 5000 }, { roomId: "b", amount: null }] });
  assert.equal(paymentLine(paymentSummary(partly, [])), "Price not set yet · Received ₹1,000");
  assert.equal(paymentLine(paymentSummary({ ...partly, advance: 0 }, [])), "Price not set yet");
});

const enquiry = (over) => ({
  name: "Fatema Merchant", phone: "+91 98765 43210", its: "12345678", city: "Surat",
  daytime: false, checkIn: "2026-02-10", checkOut: "2026-02-12",
  arrival: "09:40", departure: "18:05", adults: 2, children: 0,
  roomCount: 1, notes: "Nothing", ...over,
});

test("enquiry: complete overnight and daytime enquiries pass, 0 children is valid", () => {
  assert.equal(enquiryIsValid(enquiry({})), true);
  // Notes are the one optional field.
  assert.equal(enquiryIsValid(enquiry({ notes: "" })), true);
  assert.equal(enquiryIsValid(enquiry({ notes: "   " })), true);
  assert.equal(enquiryIsValid(enquiry({
    daytime: true, checkOut: "2026-02-10", arrival: "10:00", departure: "14:00", roomCount: 0,
  })), true);
});

test("enquiry: everything except notes is required", () => {
  for (const [over, field] of [
    [{ name: " " }, "name"],
    [{ phone: "12345" }, "phone"],
    [{ phone: "" }, "phone"],
    [{ its: "" }, "its"],
    [{ its: "1234567" }, "its"],
    [{ its: "123456789" }, "its"],
    [{ its: "1234abcd" }, "its"],
    [{ city: "  " }, "city"],
    [{ adults: undefined }, "guests"],
    [{ children: undefined }, "guests"],
    [{ adults: 0 }, "guests"],
    [{ children: -1 }, "guests"],
    [{ checkIn: "" }, "dates"],
    [{ checkOut: "2026-02-10" }, "dates"],
    [{ arrival: "" }, "times"],
    [{ departure: "" }, "times"],
    [{ roomCount: 0 }, "rooms"],
  ]) {
    assert.ok(validateEnquiry(enquiry(over))[field], `${field} should be required: ${JSON.stringify(over)}`);
  }
});

test("enquiry: daytime needs chosen hours within 12 hours, but no room", () => {
  const day = { daytime: true, checkOut: "2026-02-10", roomCount: 0 };
  assert.ok(validateEnquiry(enquiry({ ...day, arrival: "", departure: "" })).times);
  assert.ok(validateEnquiry(enquiry({ ...day, arrival: "14:00", departure: "10:00" })).times);
  assert.ok(validateEnquiry(enquiry({ ...day, arrival: "06:00", departure: "19:00" })).times);
  assert.equal(validateEnquiry(enquiry({ ...day, arrival: "10:00", departure: "14:00" })).rooms, undefined);
});


test("single login: the password decides admin vs staff", () => {
  // Owner password -> admin, staff password -> staff, anything else -> none.
  assert.equal(resolveLoginRole("owner-pass", "owner-pass", "staff-pass"), "admin");
  assert.equal(resolveLoginRole("staff-pass", "owner-pass", "staff-pass"), "staff");
  assert.equal(resolveLoginRole("wrong", "owner-pass", "staff-pass"), null);
  assert.equal(resolveLoginRole("", "owner-pass", "staff-pass"), null);
  // Identical passwords set by accident: admin takes precedence.
  assert.equal(resolveLoginRole("same-pass", "same-pass", "same-pass"), "admin");
  // Only one role configured: that role still works, the other cannot be guessed.
  assert.equal(resolveLoginRole("owner-pass", "owner-pass", null), "admin");
  assert.equal(resolveLoginRole("staff-pass", null, "staff-pass"), "staff");
  assert.equal(resolveLoginRole("staff-pass", "owner-pass", null), null);
  assert.equal(resolveLoginRole("owner-pass", null, "staff-pass"), null);
  // Neither configured: nobody gets in.
  assert.equal(resolveLoginRole("owner-pass", null, null), null);
  assert.equal(resolveLoginRole("", null, null), null);
});


test("arrival guests: name, phone and 8-digit ITS are all required", () => {
  assert.equal(validateGuestInput({ name: "Ahmed", phone: "+91 98765 43210", its: "12345678", idType: "Aadhaar" }).ok, true);
  assert.equal(validateGuestInput({ name: "Ahmed", phone: "", its: "12345678", idType: "Aadhaar" }).ok, false);
  assert.equal(validateGuestInput({ name: "Ahmed", phone: "9876543210", its: "1234567", idType: "Aadhaar" }).ok, false);
  assert.equal(validateGuestInput({ name: " ", phone: "9876543210", its: "12345678", idType: "Aadhaar" }).ok, false);
});

test("arrival status: one ID from any guest completes check-in", () => {
  const guest = (id, phone, photos) => ({ id, name: `Guest ${id}`, phone, its: "12345678", idType: "Aadhaar", idPhotos: photos });
  const stay = { id: "b1", arrivedAt: null, departedAt: null, staffNote: "", updatedAt: "", guests: [guest("1", "9876543210", []), guest("2", "9876543211", ["id.jpg"])] };
  assert.deepEqual(
    (({ complete, completeGuests, idCollected }) => ({ complete, completeGuests, idCollected }))(checkInStatus(stay, 2)),
    { complete: true, completeGuests: 2, idCollected: true },
  );
  // Legacy guest without phone displays in data but is not counted complete.
  const legacy = { ...stay, guests: [guest("1", undefined, ["id.jpg"]), guest("2", "9876543211", [])] };
  assert.equal(checkInStatus(legacy, 2).complete, false);
  assert.equal(checkInStatus(legacy, 2).completeGuests, 1);
});

test("wifi: snapshot falls back to booker and flags incomplete details", () => {
  const b = booking({ adults: 2, children: 0, name: "Booker", phone: "9876543210" });
  assert.deepEqual(wifiGuestSnapshot(b, null), {
    guests: [{ name: "Booker", phone: "9876543210" }],
    guestDetailsIncomplete: true,
  });
  const stay = { guests: [
    { name: "One", phone: "9876543210" },
    { name: "Two", phone: "9876543211" },
  ] };
  assert.equal(wifiGuestSnapshot(b, stay).guestDetailsIncomplete, false);
  const pending = { id: "w1", bookingId: "b1", roomId: "302-a", status: "pending" };
  assert.equal(openWifiRequest([pending], "b1", "302-a"), pending);
  assert.equal(openWifiRequest([{ ...pending, status: "provided" }], "b1", "302-a"), null);
});

test("current booking: arrived guests count, departed and future guests do not", () => {
  const b = booking({ status: "confirmed", start: "2026-12-28T14:00", end: "2026-12-30T11:00" });
  assert.equal(isCurrentBooking(b, { arrivedAt: "2026-12-28T13:00", departedAt: null }, "2026-12-28T12:00"), true);
  assert.equal(isCurrentBooking(b, { arrivedAt: "2026-12-28T13:00", departedAt: "2026-12-28T15:00" }, "2026-12-28T16:00"), false);
  assert.equal(isCurrentBooking(b, null, "2026-12-28T12:00"), false);
  assert.equal(isCurrentBooking(b, null, "2026-12-28T15:00"), true);
});

test("laundry: validates room, guest, phone, items and honeypot", () => {
  const input = { roomId: "302-a", guestName: "Ahmed", phone: "9876543210", items: [{ name: "Shirt", quantity: 2 }] };
  assert.equal(validateLaundryInput(input, ["302-a"]).ok, true);
  assert.equal(validateLaundryInput({ ...input, roomId: "unknown" }, ["302-a"]).ok, false);
  assert.equal(validateLaundryInput({ ...input, phone: "123" }, ["302-a"]).ok, false);
  assert.equal(validateLaundryInput({ ...input, items: [] }, ["302-a"]).ok, false);
  assert.equal(validateLaundryInput({ ...input, items: [{ name: "Shirt", quantity: 0 }] }, ["302-a"]).ok, false);
  assert.equal(validateLaundryInput({ ...input, website: "spam" }, ["302-a"]).ok, false);
});

test("laundry receipt: includes reference, clothes, bill and completion", () => {
  const text = laundryReceiptText({
    reference: "RR-L-ABC123", roomName: "Room 302-A", guestName: "Ahmed",
    createdAt: "2026-12-28T10:30", items: [{ name: "Shirt", quantity: 2 }, { name: "Trousers", quantity: 1 }],
    note: "Iron", billAmount: 450, status: "completed",
  });
  assert.match(text, /RR-L-ABC123/);
  assert.match(text, /Shirt × 2/);
  assert.match(text, /Bill amount: ₹450/);
  assert.match(text, /completed/);
});


test("Fatemi occasions: all 233 spreadsheet rows are engraved by Hijri month/day", () => {
  assert.equal(FATEMI_OCCASIONS.length, 233);
  assert.equal(FATEMI_OCCASIONS.filter((o) => o.location).length, 169);
  assert.equal(new Set(FATEMI_OCCASIONS.map((o) => `${o.month}-${o.day}`)).size, 163);
  // 1 Moharram: spreadsheet Gregorian dates for 1448 and 1449.
  assert.deepEqual(
    fatemiOccasionsOn("2026-06-15").map((o) => o.name),
    ["Pehli Taarikh Mubarak (Shehre Moharramul Haram)", "Urs Maulai Abdullah Saheb AQ"],
  );
  assert.deepEqual(
    fatemiOccasionsOn("2027-06-05").map((o) => o.name),
    fatemiOccasionsFor(1, 1).map((o) => o.name),
  );
  // Same-day multiples: four occasions on 17 Moharram in both spreadsheet years.
  assert.equal(fatemiOccasionsOn("2026-07-01").length, 4);
  assert.equal(fatemiOccasionsOn("2027-06-21").length, 4);
  assert.ok(fatemiOccasionsOn("2026-07-01").some((o) => o.name.includes("39th al-Dai")));
  // Surat location event: 6 Safar.
  const surat1448 = fatemiOccasionsOn("2026-07-20");
  const surat1449 = fatemiOccasionsOn("2027-07-10");
  assert.equal(surat1448[0].location, "Surat");
  assert.deepEqual(surat1449.map((o) => o.name), surat1448.map((o) => o.name));
  // Recurrence beyond the spreadsheet years: 17 Moharram 1450.
  const in1450 = fromFatemi(1450, 1, 17);
  assert.deepEqual(toFatemi(in1450), { y: 1450, m: 1, d: 17 });
  assert.equal(fatemiOccasionsOn(in1450).length, 4);
});

test("custom calendar events: validation, inclusive multi-day coverage and sorting", () => {
  const single = { title: "Family visit", startDate: "2027-01-10", endDate: "2027-01-10", location: "Surat", note: "" };
  assert.equal(validateCalendarEvent(single).ok, true);
  assert.equal(validateCalendarEvent({ ...single, title: " " }).ok, false);
  assert.equal(validateCalendarEvent({ ...single, startDate: "2027-02-31" }).ok, false);
  assert.equal(validateCalendarEvent({ ...single, endDate: "2027-01-09" }).ok, false);
  assert.equal(validateCalendarEvent({ ...single, endDate: "2028-01-11" }).ok, false); // 367 days inclusive
  assert.equal(validateCalendarEvent({ ...single, endDate: "2028-01-10" }).ok, true); // 366 days inclusive
  assert.equal(validateCalendarEvent({ ...single, location: "x".repeat(101) }).ok, false);
  assert.equal(validateCalendarEvent({ ...single, note: "x".repeat(501) }).ok, false);

  const multi = { id: "e1", title: "Programme", startDate: "2027-01-10", endDate: "2027-01-12", location: "", note: "", createdAt: "", updatedAt: "" };
  assert.equal(calendarEventCovers(multi, "2027-01-09"), false);
  assert.equal(calendarEventCovers(multi, "2027-01-10"), true);
  assert.equal(calendarEventCovers(multi, "2027-01-11"), true);
  assert.equal(calendarEventCovers(multi, "2027-01-12"), true);
  assert.equal(calendarEventCovers(multi, "2027-01-13"), false);
  assert.deepEqual(calendarEventsOn([multi], "2027-01-11").map((e) => e.id), ["e1"]);

  const past = { ...multi, id: "past", startDate: "2026-12-01", endDate: "2026-12-02" };
  const upcoming = { ...multi, id: "upcoming", startDate: "2027-02-01", endDate: "2027-02-01" };
  assert.deepEqual(
    sortCalendarEvents([past, upcoming, multi], "2027-01-11").map((e) => e.id),
    ["e1", "upcoming", "past"],
  );
});


test("booking confirmation message: Mustafa's exact sample format", () => {
  const settings = {
    id: "confirmationMessage",
    staffNumber1: "+91 98765 43210",
    staffNumber2: "+91 91234 56789",
    googleLocationUrl: "https://maps.app.goo.gl/example",
    instagramUrl: "https://www.instagram.com/raihanrooms/",
    updatedAt: "",
  };
  assert.equal(
    confirmationText(CONFIRMATION_PREVIEW_BOOKING, ["Room 304"], 1500, settings),
    [
      "Room is confirmed.",
      "",
      "Room: Room 304",
      "Check-in: 28 Dec, 7:10 am",
      "Check-out: 7 Jan, 2:35 pm",
      "Total: ₹35,000  Received: ₹1,500",
      "",
      "Balance to pay: ₹33,500",
      "",
      "Please carry an ID (ITS card) proof for every guest.",
      "Call and reconfirm your booking 24 hours before your arrival.",
      "",
      "Attending staff numbers:",
      "1 - +91 98765 43210",
      "2 - +91 91234 56789",
      "",
      "Google Location: https://maps.app.goo.gl/example",
      "Instagram: https://www.instagram.com/raihanrooms/",
    ].join("\n"),
  );
});

test("booking confirmation message: rooms, paid, zero received, transit and unpriced", () => {
  const settings = defaultConfirmationMessageSettings();
  const multi = booking({
    rooms: [{ roomId: "a", amount: 20000 }, { roomId: "b", amount: 15000 }],
    start: "2026-12-28T07:10", end: "2027-01-07T14:35",
  });
  const multiText = replyText(multi, ["Room 304", "Room 303"], 35000, settings);
  assert.match(multiText, /^Rooms are confirmed\./);
  assert.match(multiText, /Rooms: Room 304, Room 303/);
  assert.match(multiText, /Total: ₹35,000  Received: ₹35,000\n\nBalance to pay: ₹0/);

  const zero = replyText(booking({ rooms: [{ roomId: "a", amount: 9000 }] }), ["Room 302-B"], 0, settings);
  assert.match(zero, /Total: ₹9,000  Received: ₹0\n\nBalance to pay: ₹9,000/);

  const transit = booking({
    start: "2027-01-10T09:00", end: "2027-01-10T17:00",
    rooms: [{ roomId: "a", amount: 1500 }],
  });
  assert.match(replyText(transit, ["Room 304"], 500, settings), /^Room is confirmed\./);
  assert.match(replyText(transit, ["Room 304"], 500, settings), /Balance to pay: ₹1,000/);

  const unpriced = booking({ rooms: [{ roomId: "a", amount: null }] });
  const unpricedText = replyText(unpriced, ["Room 304"], 1500, settings);
  assert.match(unpricedText, /Total: To be confirmed  Received: ₹1,500/);
  assert.doesNotMatch(unpricedText, /Balance to pay/);
});

test("booking confirmation settings: blanks omitted, defaults and validation", () => {
  const defaults = defaultConfirmationMessageSettings();
  assert.equal(defaults.staffNumber1, "");
  assert.equal(defaults.staffNumber2, "");
  assert.equal(defaults.instagramUrl, "");
  assert.match(defaults.googleLocationUrl, /^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=/);
  assert.match(defaults.googleLocationUrl, /Begampura/);

  const blankText = confirmationText(CONFIRMATION_PREVIEW_BOOKING, ["Room 304"], 1500, {
    ...defaults, googleLocationUrl: "",
  });
  assert.doesNotMatch(blankText, /Attending staff numbers|1 -|Google Location|Instagram/);

  // A saved blank Google link is respected; only a missing record gets the default.
  assert.equal(withConfirmationMessageDefaults({ googleLocationUrl: "" }).googleLocationUrl, "");
  assert.equal(withConfirmationMessageDefaults(null).googleLocationUrl, defaults.googleLocationUrl);

  const ok = validateConfirmationMessageSettings({
    staffNumber1: "+91 98765 43210",
    staffNumber2: "",
    googleLocationUrl: "maps.app.goo.gl/example",
    instagramUrl: "@raihanrooms",
  });
  assert.equal(ok.ok, true);
  assert.equal(ok.value.staffNumber1, "+91 98765 43210");
  assert.equal(ok.value.googleLocationUrl, "https://maps.app.goo.gl/example");
  assert.equal(ok.value.instagramUrl, "https://www.instagram.com/raihanrooms/");

  assert.equal(validateConfirmationMessageSettings({
    staffNumber1: "123", staffNumber2: "", googleLocationUrl: "", instagramUrl: "",
  }).ok, false);
  assert.equal(validateConfirmationMessageSettings({
    staffNumber1: "", staffNumber2: "", googleLocationUrl: "not a link", instagramUrl: "",
  }).ok, false);
  assert.equal(validateConfirmationMessageSettings({
    staffNumber1: "", staffNumber2: "", googleLocationUrl: "", instagramUrl: "https://",
  }).ok, false);
});

test("pending booking WhatsApp text is unchanged", () => {
  const pending = booking({ status: "pending", name: "Ahmed" });
  assert.equal(
    replyText(pending, ["Room 304"], 0, defaultConfirmationMessageSettings()),
    "Salaam Ahmed, this is Raihan Rooms about your request for Room 304 (5 Jan to 7 Jan).",
  );
  const pendingTransit = booking({
    status: "pending", name: "Ahmed",
    start: "2027-01-10T09:00", end: "2027-01-10T17:00", rooms: [],
  });
  assert.match(replyText(pendingTransit, [], 0), /daytime request/);
});

import {
  archiveCancellation, cancellationMonthSummary, cancellationText, refundFor,
  stillToCollectFor, validateCancellationInput, validateRefundUpdate,
} from "../.test-build/cancellation.js";

const cancellation = (over) => ({
  cancelledAt: "2026-12-29T10:00", previousStatus: "confirmed",
  reason: "Guest requested", note: "", totalSnapshot: 35000, receivedSnapshot: 1500,
  charge: 500, refundAmount: 1000, refundStatus: "pending", refundMethod: null,
  refundDate: null, refundReference: "", includeReasonInMessage: true,
  arrivedOverride: false, recordCorrection: false, ...over,
});
const cancelledBooking = (over, cOver) => booking({
  status: "cancelled",
  rooms: [{ roomId: "304", amount: 35000 }],
  start: "2026-12-28T07:10", end: "2027-01-07T14:35",
  cancellation: cancellation(cOver), ...over,
});

test("cancellation refund maths: charge below, equal, above received, zero received", () => {
  assert.equal(refundFor(1500, 500), 1000);
  assert.equal(stillToCollectFor(1500, 500), 0);
  assert.equal(refundFor(1500, 1500), 0);
  assert.equal(stillToCollectFor(1500, 1500), 0);
  assert.equal(refundFor(1500, 2000), 0);
  assert.equal(stillToCollectFor(1500, 2000), 500);
  assert.equal(refundFor(0, 0), 0);
  assert.equal(refundFor(0, 500), 0);
  assert.equal(stillToCollectFor(0, 500), 500);
});

test("cancellation validation: reason required, refund states, dates, unpriced-safe", () => {
  const base = {
    reason: "Guest requested", note: " internal ", charge: 500, refundStatus: "pending",
    refundMethod: "", refundDate: "", refundReference: "", includeReasonInMessage: true,
    arrivedOverride: false,
  };
  const ok = validateCancellationInput(base, 1500, "2026-12-29");
  assert.equal(ok.ok, true);
  assert.equal(ok.value.refundAmount, 1000);
  assert.equal(ok.value.refundStatus, "pending");
  assert.equal(ok.value.note, "internal");

  assert.equal(validateCancellationInput({ ...base, reason: "" }, 1500, "2026-12-29").ok, false);
  assert.equal(validateCancellationInput({ ...base, reason: "Made up" }, 1500, "2026-12-29").ok, false);
  assert.equal(validateCancellationInput({ ...base, charge: -1 }, 1500, "2026-12-29").ok, false);

  // Charge covers everything received: refund state is forced to none.
  const none = validateCancellationInput({ ...base, charge: 1500, refundStatus: "refunded" }, 1500, "2026-12-29");
  assert.equal(none.ok, true);
  assert.equal(none.value.refundStatus, "none");
  assert.equal(none.value.refundAmount, 0);

  // Zero received, zero charge (pending enquiry): simple no-refund flow.
  const zero = validateCancellationInput({ ...base, charge: 0 }, 0, "2026-12-29");
  assert.equal(zero.ok, true);
  assert.equal(zero.value.refundStatus, "none");

  // Refunded now needs a method and a real, non-future date.
  assert.equal(validateCancellationInput({ ...base, refundStatus: "refunded" }, 1500, "2026-12-29").ok, false);
  assert.equal(validateCancellationInput(
    { ...base, refundStatus: "refunded", refundMethod: "UPI", refundDate: "2026-12-30" }, 1500, "2026-12-29",
  ).ok, false);
  const paid = validateCancellationInput(
    { ...base, refundStatus: "refunded", refundMethod: "UPI", refundDate: "2026-12-29", refundReference: " ref1 " },
    1500, "2026-12-29",
  );
  assert.equal(paid.ok, true);
  assert.equal(paid.value.refundReference, "ref1");

  // Refund update later: pending -> refunded, and back for correction.
  assert.equal(validateRefundUpdate({ refundStatus: "refunded", refundMethod: "Cash", refundDate: "2026-12-29", refundReference: "" }, 1000, "2026-12-29").ok, true);
  assert.equal(validateRefundUpdate({ refundStatus: "pending", refundMethod: "", refundDate: "", refundReference: "" }, 1000, "2026-12-29").ok, true);
  assert.equal(validateRefundUpdate({ refundStatus: "pending", refundMethod: "", refundDate: "", refundReference: "" }, 0, "2026-12-29").ok, false);
});

test("cancellation WhatsApp message: exact sample and variants", () => {
  assert.equal(
    cancellationText(cancelledBooking(), ["Room 304"]),
    [
      "Booking cancelled.",
      "",
      "Room: Room 304",
      "Check-in: 28 Dec, 7:10 am",
      "Check-out: 7 Jan, 2:35 pm",
      "Total: ₹35,000  Received: ₹1,500",
      "Cancellation charge: ₹500",
      "Refund: ₹1,000 pending",
      "",
      "Reason: Guest requested",
      "",
      "Please contact us if this cancellation was not requested by you.",
    ].join("\n"),
  );

  const refunded = cancellationText(cancelledBooking({}, {
    refundStatus: "refunded", refundMethod: "UPI", refundDate: "2026-12-29",
  }), ["Room 304"]);
  assert.match(refunded, /Refund: ₹1,000 refunded via UPI on 29 Dec/);

  const noRefund = cancellationText(cancelledBooking({}, {
    charge: 1500, refundAmount: 0, refundStatus: "none", includeReasonInMessage: false,
  }), ["Room 304"]);
  assert.match(noRefund, /Cancellation charge: ₹1,500\nNo refund due/);
  assert.doesNotMatch(noRefund, /Reason:/);

  const still = cancellationText(cancelledBooking({}, {
    charge: 2000, refundAmount: 0, refundStatus: "none", includeReasonInMessage: false,
  }), ["Room 304"]);
  assert.match(still, /Amount still to pay: ₹500/);

  const multi = cancellationText(
    cancelledBooking({ rooms: [{ roomId: "304", amount: 20000 }, { roomId: "303", amount: 15000 }] }),
    ["Room 304", "Room 303"],
  );
  assert.match(multi, /Rooms: Room 304, Room 303/);

  // Unpriced: no invented total.
  const unpriced = cancellationText(cancelledBooking(
    { rooms: [{ roomId: "304", amount: null }] },
    { totalSnapshot: null, receivedSnapshot: 1500 },
  ), ["Room 304"]);
  assert.match(unpriced, /Total: To be confirmed  Received: ₹1,500/);

  // Snapshot wins over later edits to the booking amounts.
  const edited = cancellationText(cancelledBooking({ rooms: [{ roomId: "304", amount: 99999 }], advance: 9999 }), ["Room 304"], 9999);
  assert.match(edited, /Total: ₹35,000  Received: ₹1,500/);

  // replyText routes cancelled bookings to the cancellation format, never generic text.
  assert.match(replyText(cancelledBooking(), ["Room 304"], 1500), /^Booking cancelled\./);
});

test("re-confirming archives the cancellation; month summary does not double-count", () => {
  const b = cancelledBooking();
  const archived = archiveCancellation(b);
  assert.equal(archived.cancellation, null);
  assert.equal(archived.cancellationHistory.length, 1);
  assert.equal(archived.cancellationHistory[0].charge, 500);

  const refundedLater = cancelledBooking({}, {
    cancelledAt: "2026-11-20T10:00", refundStatus: "refunded",
    refundMethod: "UPI", refundDate: "2026-12-02",
  });
  const dec = cancellationMonthSummary([b, refundedLater], "2026-12");
  assert.equal(dec.count, 1);
  assert.equal(dec.chargesRetained, 500);
  assert.equal(dec.refundsPending, 1000);
  assert.equal(dec.refundsPaid, 1000); // paid in December, cancelled in November
  assert.equal(dec.stillToCollect, 0);

  const overCharge = cancelledBooking({}, { charge: 2000, refundAmount: 0, refundStatus: "none" });
  const s = cancellationMonthSummary([overCharge], "2026-12");
  assert.equal(s.chargesRetained, 1500); // only what was actually received is kept
  assert.equal(s.stillToCollect, 500);
});

/* Elderly simple form (/easy-booking) */

const easy = (over) => ({
  name: "Hajra Ben", phone: "98765 43210", its: "12345678",
  arrivalDate: "2027-01-10", arrivalTime: "morning",
  leavingDate: "2027-01-12", leavingTime: "",
  adults: 2, children: 0, city: "", needs: [], notes: "",
  ...over,
});
const EASY_TODAY = "2026-12-30";

test("simple form: complete request passes; city, needs and notes are optional", () => {
  assert.equal(easyBookingIsValid(easy({}), EASY_TODAY), true);
  assert.equal(easyBookingIsValid(easy({ city: "Mumbai", needs: ["Ground floor"], notes: "Near lift" }), EASY_TODAY), true);
  assert.equal(easyBookingIsValid(easy({ children: 3 }), EASY_TODAY), true);
});

test("simple form: ITS is compulsory and must be exactly 8 digits", () => {
  for (const its of ["", " ", "1234567", "123456789", "1234abcd"]) {
    assert.ok(validateEasyBooking(easy({ its }), EASY_TODAY).its, `ITS ${JSON.stringify(its)} must be rejected`);
  }
  assert.equal(validateEasyBooking(easy({ its: "1234 5678" }), EASY_TODAY).its, undefined);
});

test("simple form: name, phone, dates, approx time and adults are required", () => {
  for (const [over, field] of [
    [{ name: " " }, "name"],
    [{ phone: "" }, "phone"],
    [{ phone: "12345" }, "phone"],
    [{ arrivalDate: "" }, "arrivalDate"],
    [{ arrivalDate: "2026-12-29" }, "arrivalDate"], // already passed
    [{ arrivalDate: "2027-02-31" }, "arrivalDate"], // not a real date
    [{ arrivalTime: "" }, "arrivalTime"],
    [{ arrivalTime: "noon" }, "arrivalTime"],
    [{ leavingDate: "" }, "leavingDate"],
    [{ leavingDate: "2027-01-09" }, "leavingDate"], // before arrival
    [{ adults: 0 }, "adults"],
    [{ adults: undefined }, "adults"],
    [{ children: -1 }, "children"],
  ]) {
    assert.ok(validateEasyBooking(easy(over), EASY_TODAY)[field], `${field} should be required: ${JSON.stringify(over)}`);
  }
});

test("simple form: same-day leaving needs a later approx leaving time", () => {
  const sameDay = { leavingDate: "2027-01-10", arrivalTime: "morning" };
  assert.ok(validateEasyBooking(easy({ ...sameDay, leavingTime: "" }), EASY_TODAY).leavingTime);
  assert.ok(validateEasyBooking(easy({ ...sameDay, leavingTime: "morning" }), EASY_TODAY).leavingTime);
  assert.equal(easyBookingIsValid(easy({ ...sameDay, leavingTime: "evening" }), EASY_TODAY), true);
  // Night arrival cannot leave the same day.
  assert.ok(validateEasyBooking(easy({ ...sameDay, arrivalTime: "night", leavingTime: "night" }), EASY_TODAY).leavingTime);
});

test("simple form: approx times map to stored times and labels are preserved", () => {
  assert.deepEqual(APPROX_TIMES.map((t) => [t.key, t.time]), [
    ["morning", "09:00"], ["afternoon", "14:00"], ["evening", "18:00"], ["night", "21:00"],
  ]);
  const overnight = buildEasyBookingRequest(easy({ needs: ["Ground floor", "Bogus need", "Lift needed"], notes: "Slow walking" }));
  assert.equal(overnight.start, "2027-01-10T09:00");
  assert.equal(overnight.end, "2027-01-12T11:00"); // leaving-day placeholder, labelled approximate
  assert.equal(overnight.sameDay, false);
  assert.match(overnight.approxArrival, /^Morning \(around 9/);
  assert.equal(overnight.approxLeaving, null);
  assert.deepEqual(overnight.needs, ["Ground floor", "Lift needed"]); // unknown needs dropped
  assert.match(overnight.notes, /Simple form request/);
  assert.match(overnight.notes, /Approx arrival: Morning/);
  assert.match(overnight.notes, /Needs: Ground floor, Lift needed/);
  assert.match(overnight.notes, /Slow walking/);
  assert.equal(overnight.its, "12345678");

  const sameDay = buildEasyBookingRequest(easy({ leavingDate: "2027-01-10", leavingTime: "evening" }));
  assert.equal(sameDay.start, "2027-01-10T09:00");
  assert.equal(sameDay.end, "2027-01-10T18:00");
  assert.equal(sameDay.sameDay, true);
  assert.match(sameDay.approxLeaving, /^Evening \(around 6/);
});

test("simple form: roomless overnight simple request gets ranked suggestions", () => {
  const simpleOvernight = booking({
    status: "pending", source: "simple", rooms: [],
    start: "2027-01-10T09:00", end: "2027-01-12T11:00",
  });
  assert.equal(needsRoomSuggestions(simpleOvernight), true);
  assert.equal(isTransitRequest(simpleOvernight), false); // not transit, still suggested
  // Website overnight requests already chose rooms; manual roomless is not auto-suggested.
  assert.equal(needsRoomSuggestions({ ...simpleOvernight, source: "website" }), false);
  assert.equal(needsRoomSuggestions({ ...simpleOvernight, source: "manual" }), false);
  assert.equal(needsRoomSuggestions({ ...simpleOvernight, rooms: [{ roomId: "r", amount: null }] }), false);
  assert.equal(needsRoomSuggestions({ ...simpleOvernight, status: "confirmed" }), false);
  // Transit detection is unchanged.
  assert.equal(needsRoomSuggestions(booking({
    status: "pending", source: "website", rooms: [],
    start: "2027-01-10T10:00", end: "2027-01-10T14:00",
  })), true);

  const rooms = [
    troom({ id: "big", name: "Room Big", sleeps: 6, floor: "Ground floor" }),
    troom({ id: "small", name: "Room Small", sleeps: 2, floor: "5th floor" }),
    troom({ id: "taken", name: "Room Taken", sleeps: 2, floor: "Ground floor" }),
  ];
  const bookings = [booking({
    id: "clash", start: "2027-01-11T10:00", end: "2027-01-13T10:00",
    rooms: [{ roomId: "taken", amount: 1000 }],
  })];
  const rec = recommendRoomsForRequest({
    rooms, bookings, blocks: [],
    range: { start: simpleOvernight.start, end: simpleOvernight.end },
    partySize: 2, ignoreBookingId: simpleOvernight.id,
  });
  assert.deepEqual(rec.suggestions.map((x) => x.room.id), ["small", "big"]);
  assert.match(rec.suggestions[0].reasons.join(" "), /Free for the whole stay/);
});

test("simple form does not weaken the main /book enquiry rules", () => {
  // Main enquiry still requires ITS, city, exact times and a chosen room.
  assert.ok(validateEnquiry(enquiry({ its: "" })).its);
  assert.ok(validateEnquiry(enquiry({ city: "" })).city);
  assert.ok(validateEnquiry(enquiry({ arrival: "" })).times);
  assert.ok(validateEnquiry(enquiry({ roomCount: 0 })).rooms);
});

test("simple form: ground-floor need pushes ground rooms up suggestions", () => {
  const rooms = [
    troom({ id: "up", name: "Room Up", sleeps: 2, floor: "3rd floor" }),
    troom({ id: "ground", name: "Room Ground", sleeps: 2, floor: "Ground floor" }),
  ];
  const range = { start: "2027-01-10T09:00", end: "2027-01-12T11:00" };
  const rec = recommendRoomsForRequest({ rooms, bookings: [], blocks: [], range, partySize: 2, preferGroundFloor: true });
  assert.equal(rec.suggestions[0].room.id, "ground");
  assert.match(rec.suggestions[0].reasons.join(" "), /Ground floor, as requested/);
});

// --- Random-testing pass, 31 Dec 2026: regression tests for bugs found ---
import { inHijriRange } from "../.test-build/fatemi.js";

test("random pass: ground-floor need outranks a tighter gap upstairs", () => {
  const rooms = [
    troom({ id: "up", name: "Room Up", sleeps: 2, floor: "3rd floor" }),
    troom({ id: "ground", name: "Room Ground", sleeps: 2, floor: "Ground floor" }),
  ];
  // The upstairs room slots tightly between neighbours (small gap); the
  // ground room is free for days. A wheelchair guest must still get ground.
  const bookings = [
    booking({ id: "before", status: "confirmed", rooms: [{ roomId: "up", amount: 1000 }], start: "2027-01-08T14:00", end: "2027-01-10T05:00" }),
    booking({ id: "after", status: "confirmed", rooms: [{ roomId: "up", amount: 1000 }], start: "2027-01-12T15:00", end: "2027-01-13T11:00" }),
  ];
  const range = { start: "2027-01-10T09:00", end: "2027-01-12T11:00" };
  const rec = recommendRoomsForRequest({ rooms, bookings, blocks: [], range, partySize: 2, preferGroundFloor: true });
  assert.equal(rec.suggestions[0].room.id, "ground");
  // Without the need, the tight upstairs slot wins (best-fit unchanged).
  const rec2 = recommendRoomsForRequest({ rooms, bookings, blocks: [], range, partySize: 2 });
  assert.equal(rec2.suggestions[0].room.id, "up");
});

test("random pass: hijri price range may wrap the Fatemi new year", () => {
  // 25 Zilhaj -> 5 Moharram crosses the year boundary on purpose.
  const d = fromFatemi(1448, 12, 27);
  assert.equal(inHijriRange(d, 12, 25, 1, 5), true);
  const mid = fromFatemi(1448, 6, 15);
  assert.equal(inHijriRange(mid, 12, 25, 1, 5), false);
});

test("random pass: buffer edges at midnight and month boundary", () => {
  const a = { start: "2027-01-31T22:00", end: "2027-02-01T01:00" };
  assert.equal(staysTooClose(a, { start: "2027-02-01T03:00", end: "2027-02-01T06:00" }), false);
  assert.equal(staysTooClose(a, { start: "2027-02-01T02:59", end: "2027-02-01T06:00" }), true);
  assert.equal(staysTooClose(a, { start: "2027-01-31T18:00", end: "2027-01-31T20:00" }), false);
  assert.equal(staysTooClose(a, { start: "2027-01-31T18:00", end: "2027-01-31T20:01" }), true);
});

test("room order: Ground, then 3rd, then 5th, Room Dummas last, everywhere", () => {
  const expected = ["g1", "g2", "302-a", "302-b", "303", "304", "501-a", "501-b", "501-c", "dummas"];
  // The static list itself is in house order (public pages, sitemap, next-room).
  assert.deepEqual(ROOMS.map((r) => r.id), expected);
  assert.deepEqual(
    ROOMS.map((r) => r.name),
    ["Room G1 Couple Room", "Room G2 VIP Family Room", "Room 302-A", "Room 302-B", "Room 303",
     "Room 304", "Room 501 A", "Room 501 B", "Room 501 C", "Room Dummas"],
  );
  // Shuffled input (e.g. laundry dropdown source) sorts back to house order.
  const shuffled = [...ROOMS].reverse();
  assert.deepEqual(sortRooms(shuffled).map((r) => r.id), expected);
  // A subset keeps the same relative order.
  assert.deepEqual(
    sortRooms(ROOMS.filter((r) => ["dummas", "501-b", "g2", "303"].includes(r.id))).map((r) => r.id),
    ["g2", "303", "501-b", "dummas"],
  );
});

test("room order survives owner floor edits; Dummas is last whatever its floor says", () => {
  const edited = ROOMS.map((r) =>
    r.id === "501-a" ? { ...r, floor: "Ground floor" }
    : r.id === "g1" ? { ...r, floor: "5th floor" }
    : r.id === "dummas" ? { ...r, floor: "Ground floor" }
    : r,
  );
  const ids = sortRooms(edited).map((r) => r.id);
  assert.equal(ids[0], "g2"); // still ground, canonical order within the floor
  assert.ok(ids.indexOf("501-a") < ids.indexOf("302-a"), "moved to Ground floor, so before 3rd");
  assert.ok(ids.indexOf("g1") > ids.indexOf("304"), "moved to 5th floor, so after every 3rd-floor room");
  assert.equal(ids[ids.length - 1], "dummas");
  assert.equal(roomFloorRank("Ground floor"), 0);
  assert.ok(roomFloorRank("3rd floor") < roomFloorRank("5th floor"));
  assert.ok(roomFloorRank("To confirm") > roomFloorRank("5th floor"));
});

test("booking rooms picked in click order display in house order", () => {
  assert.deepEqual(sortRoomIds(["dummas", "501-c", "g1", "303"]), ["g1", "303", "501-c", "dummas"]);
  const picked = [
    { roomId: "501-a", amount: 1000 },
    { roomId: "dummas", amount: 2000 },
    { roomId: "g2", amount: 3000 },
    { roomId: "302-b", amount: 4000 },
  ];
  assert.deepEqual(
    sortByRoomId(picked, (r) => r.roomId).map((r) => r.roomId),
    ["g2", "302-b", "501-a", "dummas"],
  );
  assert.ok(compareRoomIds("g1", "302-a") < 0);
  assert.ok(compareRoomIds("dummas", "501-c") > 0);
});
