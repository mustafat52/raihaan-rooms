import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getDayUsePercent, getRooms, getRules } from "@/lib/data";
import { priceWindow, stayWindow } from "@/lib/stay";
import { DATE_RE, newId, todayIST } from "@/lib/time";
import type { Booking } from "@/lib/types";

// The booking form on the public site posts here, so each WhatsApp request also lands in the
// owner's admin app as a pending request. The site still opens WhatsApp if this call fails.
const hits = new Map<string, number[]>();

const clean = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const recent = (hits.get(ip) ?? []).filter((t) => Date.now() - t < 3_600_000);
  if (recent.length >= 10) return NextResponse.json({ ok: false, error: "Too many requests." }, { status: 429 });
  hits.set(ip, [...recent, Date.now()]);

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request." }, { status: 400 });
  }

  const name = clean(body.name, 80);
  const phone = clean(body.phone, 25);
  const checkIn = clean(body.checkIn, 10);
  const checkOut = clean(body.checkOut, 10);
  const roomIds = Array.isArray(body.roomIds) ? [...new Set(body.roomIds.map(String))] : [];
  const all = await getRooms();
  const rooms = roomIds.filter((id) => all.some((r) => r.id === id)).slice(0, 12);

  if (name.length < 2 || phone.replace(/\D/g, "").length < 10) {
    return NextResponse.json({ ok: false, error: "Name and phone are needed." }, { status: 400 });
  }
  const arrival = clean(body.arrival, 5);
  const departure = clean(body.departure, 5);
  const timeOk = (t: string) => t === "" || /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  if (!DATE_RE.test(checkIn) || !DATE_RE.test(checkOut) || checkIn < todayIST() || !timeOk(arrival) || !timeOk(departure)) {
    return NextResponse.json({ ok: false, error: "Check the dates." }, { status: 400 });
  }
  const win = stayWindow(checkIn, checkOut, arrival, departure);
  if (!win || !win.ok) {
    return NextResponse.json({ ok: false, error: win && !win.ok ? win.reason : "Check the dates." }, { status: 400 });
  }
  const w = win.w;
  if (rooms.length === 0) return NextResponse.json({ ok: false, error: "Choose a room." }, { status: 400 });

  const budget = Math.round(Number(body.budget) || 0);
  const notes = [
    w.kind === "day" ? "Day use (same day)." : "",
    arrival ? `Expected arrival ${arrival}.` : "",
    departure ? `Expected check-out ${departure}.` : "",
    budget > 0 ? `Guest budget ₹${budget} (${body.budgetMode === "night" ? "per night" : "whole stay"}).` : "",
    clean(body.notes, 500),
  ].filter(Boolean).join(" ");
  const [rules, dayPct] = await Promise.all([getRules(), getDayUsePercent()]);
  const now = new Date().toISOString();
  const booking: Booking = {
    id: newId(),
    status: "pending",
    source: "website",
    name,
    phone,
    its: clean(body.its, 12),
    city: clean(body.city, 60),
    // Priced from the owner's price list, so the amounts are ready when the owner opens the request.
    rooms: rooms.map((roomId) => ({
      roomId,
      amount: priceWindow(roomId, all.find((r) => r.id === roomId)?.baseRate ?? null, rules, w, dayPct).total,
    })),
    start: w.start,
    end: w.end,
    adults: Math.min(50, Math.max(1, Number(body.adults) || 1)),
    children: Math.min(50, Math.max(0, Number(body.children) || 0)),
    advance: 0,
    notes,
    createdAt: now,
    updatedAt: now,
  };
  try {
    await db.put("bookings", booking.id, booking);
  } catch {
    return NextResponse.json({ ok: false, error: "Could not save." }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}
