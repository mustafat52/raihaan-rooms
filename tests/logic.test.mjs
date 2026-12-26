// Logic tests for the booking core. Run with `npm test` — it compiles the
// pure lib modules to .test-build/ first, then runs Node's test runner.
// No extra dependencies.
import test from "node:test";
import assert from "node:assert/strict";
import { isValidDate, isValidDT, isValidMonth, addDays, diffDays } from "../.test-build/time.js";
import { overlaps, findConflicts, staysTooClose } from "../.test-build/availability.js";
import { paymentSummary } from "../.test-build/payments.js";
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
  const previous = { start: "2026-01-05T13:00", end: "2026-01-07T11:00" };
  const exactlyTwoHours = { start: "2026-01-07T13:00", end: "2026-01-08T11:00" };
  const oneHour59 = { start: "2026-01-07T12:59", end: "2026-01-08T11:00" };
  const overlapping = { start: "2026-01-07T10:00", end: "2026-01-08T11:00" };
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
  const existing = booking({ id: "old", start: "2026-01-05T13:00", end: "2026-01-07T11:00" });
  const tooEarly = { start: "2026-01-07T12:00", end: "2026-01-08T11:00" };
  const hit = findConflicts("room-1", tooEarly, [existing], [])[0];
  assert.equal(hit.reason, "buffer");
  assert.equal(hit.earliestArrival, "2026-01-07T13:00");
  assert.equal(findConflicts("room-2", tooEarly, [existing], []).length, 0);
  assert.equal(findConflicts("room-1", tooEarly, [booking({ ...existing, status: "pending" })], []).length, 0);

  const next = booking({ id: "next", start: "2026-01-09T13:00", end: "2026-01-10T11:00" });
  const leavesTooLate = { start: "2026-01-08T13:00", end: "2026-01-09T11:30" };
  const reverse = findConflicts("room-1", leavesTooLate, [next], [])[0];
  assert.equal(reverse.reason, "buffer");
  assert.equal(reverse.latestCheckout, "2026-01-09T11:00");

  // Owner locks do not gain a housekeeping buffer.
  const lock = { id: "lock", roomIds: ["room-1"], start: "2026-01-07T11:30", end: "2026-01-07T12:30", reason: "Repair", createdAt: "" };
  assert.equal(findConflicts("room-1", tooEarly, [], [lock]).length, 1); // overlaps the lock itself
  const afterLock = { start: "2026-01-07T12:30", end: "2026-01-08T11:00" };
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
