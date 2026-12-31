import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getBookings } from "@/lib/data";
import { buildEasyBookingRequest, validateEasyBooking, type EasyBookingInput } from "@/lib/easy-booking";
import { sendEnquiryEmail } from "@/lib/enquiry-email";
import { withSerial } from "@/lib/serial";
import { datePart, newId, todayIST } from "@/lib/time";
import type { Booking } from "@/lib/types";

// The elderly-first simple form posts here. No password by design, so this
// is contained like /laundary: strict validation, honeypot, payload cap,
// rate limit, and it never exposes any existing record. The request lands
// in admin as pending and roomless; the owner allots a room and calls.
// No WhatsApp is opened for the guest.
const hits = new Map<string, number[]>();

const clean = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);
const digits = (v: string) => v.replace(/\D/g, "");

export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const recent = (hits.get(ip) ?? []).filter((t) => Date.now() - t < 3_600_000);
  if (recent.length >= 10) {
    return NextResponse.json(
      { ok: false, error: "Too many requests from this phone. Please wait a little, or call the owner." },
      { status: 429 },
    );
  }
  hits.set(ip, [...recent, Date.now()]);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.some((t) => Date.now() - t < 3_600_000)) hits.delete(k);
  }

  const length = Number(req.headers.get("content-length") ?? 0);
  if (length > 8192) return NextResponse.json({ ok: false, error: "Please write a little less." }, { status: 413 });

  let body: Record<string, unknown>;
  try {
    const text = await req.text();
    if (text.length > 8192) return NextResponse.json({ ok: false, error: "Please write a little less." }, { status: 413 });
    body = JSON.parse(text) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: "Something went wrong. Please try again." }, { status: 400 });
  }

  // Honeypot: a real guest never sees or fills this field. Answer as if it
  // worked, but save nothing.
  if (clean(body.website, 100)) return NextResponse.json({ ok: true });

  const input: EasyBookingInput = {
    name: clean(body.name, 80),
    phone: clean(body.phone, 25),
    its: clean(body.its, 12),
    arrivalDate: clean(body.arrivalDate, 10),
    arrivalTime: clean(body.arrivalTime, 20),
    leavingDate: clean(body.leavingDate, 10),
    leavingTime: clean(body.leavingTime, 20),
    adults: body.adults,
    children: body.children,
    city: clean(body.city, 200),
    needs: Array.isArray(body.needs) ? body.needs.slice(0, 10) : [],
    notes: clean(body.notes, 1000),
  };

  const errors = validateEasyBooking(input, todayIST());
  const firstError = Object.values(errors)[0];
  if (firstError) return NextResponse.json({ ok: false, error: firstError, errors }, { status: 400 });

  const request = buildEasyBookingRequest(input);

  // Serialised so a double-tap (or a retry on a slow connection) cannot
  // create two identical pending requests.
  const outcome = await withSerial("easy-booking-public", async (): Promise<"saved" | "duplicate" | "failed"> => {
    try {
      const pending = await getBookings([{ field: "status", eq: "pending" }]);
      const tenMinutesAgo = Date.now() - 10 * 60_000;
      const duplicate = pending.some(
        (b) =>
          b.source === "simple" &&
          digits(b.phone) === digits(request.phone) &&
          b.start === request.start &&
          b.end === request.end &&
          Date.parse(b.createdAt) > tenMinutesAgo,
      );
      if (duplicate) return "duplicate";

      const now = new Date().toISOString();
      const booking: Booking = {
        id: newId(),
        status: "pending",
        source: "simple",
        approxArrival: request.approxArrival,
        approxLeaving: request.approxLeaving,
        needs: request.needs,
        name: request.name,
        phone: request.phone,
        its: request.its,
        city: request.city,
        // No room chosen: the owner allots one from the suggestions.
        rooms: [],
        start: request.start,
        end: request.end,
        adults: request.adults,
        children: request.children,
        advance: 0,
        notes: request.notes,
        createdAt: now,
        updatedAt: now,
      };
      await db.put("bookings", booking.id, booking);
      return "saved";
    } catch {
      return "failed";
    }
  });

  if (outcome === "failed") {
    return NextResponse.json(
      { ok: false, error: "Your request could not be sent. Please try again, or call the owner." },
      { status: 500 },
    );
  }

  if (outcome === "saved") {
    revalidatePath("/admin", "layout");
    // Email copy for the owner. Failure never blocks the saved request.
    await sendEnquiryEmail({
      name: request.name,
      phone: request.phone,
      its: request.its,
      city: request.city,
      checkIn: datePart(request.start),
      checkOut: datePart(request.end),
      // Approximate labels are sent instead of the mapped placeholder times.
      arrival: "",
      departure: "",
      daytime: request.sameDay,
      simple: true,
      approxArrival: request.approxArrival,
      approxLeaving: request.approxLeaving,
      needs: request.needs,
      adults: request.adults,
      children: request.children,
      rooms: [],
      estimates: [],
      total: null,
      notes: clean(body.notes, 500),
    });
  }

  return NextResponse.json({ ok: true, duplicate: outcome === "duplicate" });
}
