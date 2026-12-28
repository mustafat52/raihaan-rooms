// Logic tests for the booking core. Run with `npm test` — it compiles the
// pure lib modules to .test-build/ first, then runs Node's test runner.
// No extra dependencies.
import test from "node:test";
import assert from "node:assert/strict";
import { isValidDate, isValidDT, isValidMonth, addDays, diffDays } from "../.test-build/time.js";
import { overlaps, findConflicts, staysTooClose, dayStatus, isTransitRequest, recommendTransitRooms } from "../.test-build/availability.js";
import { roomBusy, roomAvailability, nightOccupied, rangeHasOccupiedNight } from "../.test-build/public-pricing.js";
import { paymentSummary, paymentLine } from "../.test-build/payments.js";
import { validateEnquiry, enquiryIsValid } from "../.test-build/enquiry-validation.js";
import { resolveLoginRole } from "../.test-build/login-role.js";
import {
  checkInStatus, isCurrentBooking, laundryReceiptText, openWifiRequest,
  validateGuestInput, validateLaundryInput, wifiGuestSnapshot,
} from "../.test-build/operations.js";
import { stayNights, quote } from "../.test-build/pricing.js";
import { monthStats } from "../.test-build/stats.js";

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
