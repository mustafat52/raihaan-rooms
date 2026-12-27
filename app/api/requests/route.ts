import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getRooms, getRules } from "@/lib/data";
import { quote } from "@/lib/pricing";
import { addDays, diffDays, isValidDate, newId, todayIST } from "@/lib/time";
import { sendEnquiryEmail } from "@/lib/enquiry-email";
import { validateEnquiry } from "@/lib/enquiry-validation";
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
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.some((t) => Date.now() - t < 3_600_000)) hits.delete(k);
  }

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
  const rooms = roomIds.filter((id) => all.some((r) => r.id === id && r.active)).slice(0, 12);

  const its = clean(body.its, 12).replace(/\s/g, "");
  const city = clean(body.city, 60);
  const guestNotes = clean(body.notes, 500);
  const arrival = clean(body.arrival, 5);
  const departure = clean(body.departure, 5);
  const timeOk = (t: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
  // Daytime only: a few hours on one date, no room chosen. The owner allots a room.
  // Stay type itself is required: it must arrive as an explicit boolean.
  if (typeof body.daytime !== "boolean") {
    return NextResponse.json({ ok: false, error: "Choose the type of stay." }, { status: 400 });
  }
  const daytime = body.daytime;
  // Nothing on the enquiry form is optional — same checks as the browser.
  const errors = validateEnquiry({
    name,
    phone,
    its,
    city,
    daytime,
    checkIn,
    checkOut,
    arrival,
    departure,
    adults: body.adults,
    children: body.children,
    roomCount: daytime ? 0 : rooms.length,
    notes: guestNotes,
  });
  const firstError = Object.values(errors)[0];
  if (firstError) {
    return NextResponse.json({ ok: false, error: firstError, errors }, { status: 400 });
  }
  if (
    !isValidDate(checkIn) ||
    !isValidDate(checkOut) ||
    checkIn < todayIST() ||
    checkIn > addDays(todayIST(), 365) ||
    diffDays(checkIn, checkOut) > 60
  ) {
    return NextResponse.json({ ok: false, error: "Check the dates." }, { status: 400 });
  }
  if (daytime) {
    const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
    if (checkOut !== checkIn || !timeOk(arrival) || !timeOk(departure) || mins(departure) <= mins(arrival) || mins(departure) - mins(arrival) > 12 * 60) {
      return NextResponse.json({ ok: false, error: "Check the date and hours." }, { status: 400 });
    }
  } else {
    if (checkOut <= checkIn) return NextResponse.json({ ok: false, error: "Check the dates." }, { status: 400 });
    // No standard check-in/checkout time exists, so an overnight enquiry
    // must carry the guest's exact arrival and departure times.
    if (!timeOk(arrival) || !timeOk(departure)) {
      return NextResponse.json({ ok: false, error: "Choose your arrival and check-out times." }, { status: 400 });
    }
    if (rooms.length === 0) return NextResponse.json({ ok: false, error: "Choose a room." }, { status: 400 });
  }

  const notes = [
    daytime ? `Daytime only, no overnight stay: ${arrival} to ${departure}. Room to be allotted.` : `Arrival ${arrival}, check-out ${departure}.`,
    guestNotes,
  ].filter(Boolean).join(" ");
  const rules = await getRules();
  const now = new Date().toISOString();
  const booking: Booking = {
    id: newId(),
    status: "pending",
    source: "website",
    name,
    phone,
    its,
    city,
    // Priced from the owner's price list, so the amounts are ready when the owner opens the request.
    rooms: daytime
      ? []
      : rooms.map((roomId) => ({
          roomId,
          amount: quote(roomId, checkIn, checkOut, all.find((r) => r.id === roomId)?.baseRate ?? null, rules).total,
        })),
    // Exact guest-chosen times, stored as given — never substituted.
    start: `${checkIn}T${arrival}`,
    end: daytime ? `${checkIn}T${departure}` : `${checkOut}T${departure}`,
    adults: body.adults as number,
    children: body.children as number,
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

  // Send the owner an email copy of the same enquiry. The saved admin request
  // and WhatsApp flow remain available even if email is not configured yet or
  // the email provider is temporarily unavailable.
  const selectedRooms = rooms
    .map((roomId) => all.find((room) => room.id === roomId))
    .filter((room) => room !== undefined);
  const estimates = booking.rooms.map((room) => ({ roomId: room.roomId, total: room.amount }));
  const total =
    estimates.length > 0 && estimates.every((estimate) => estimate.total !== null)
      ? estimates.reduce((sum, estimate) => sum + (estimate.total ?? 0), 0)
      : null;

  await sendEnquiryEmail({
    name,
    phone,
    its,
    city: booking.city,
    checkIn,
    checkOut,
    arrival,
    departure,
    daytime,
    adults: booking.adults,
    children: booking.children,
    rooms: daytime ? [] : selectedRooms,
    estimates: daytime ? [] : estimates,
    total: daytime ? null : total,
    notes: guestNotes,
  });

  return NextResponse.json({ ok: true });
}
