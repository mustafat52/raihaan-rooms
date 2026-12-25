// Logic tests for the booking core. Run with `npm test` — it compiles the
// pure lib modules to .test-build/ first, then runs Node's test runner.
// No extra dependencies.
import test from "node:test";
import assert from "node:assert/strict";
import { isValidDate, isValidDT, isValidMonth, addDays, diffDays } from "../.test-build/time.js";
import { overlaps, findConflicts } from "../.test-build/availability.js";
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

test("checkout morning does not clash with next check-in", () => {
  const a = { start: "2026-01-05T11:00", end: "2026-01-07T10:00" };
  const b = { start: "2026-01-07T11:00", end: "2026-01-08T10:00" };
  assert.equal(overlaps(a, b), false);
  const early = { start: "2026-01-07T09:00", end: "2026-01-08T10:00" };
  assert.equal(overlaps(a, early), true);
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
