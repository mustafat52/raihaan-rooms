"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getBookingsEndingFrom, getLaundryOrders, getRooms } from "@/lib/data";
import { isCurrentBooking, validateLaundryInput, type LaundryInput } from "@/lib/operations";
import { addMinutes } from "@/lib/availability";
import { withSerial } from "@/lib/serial";
import { addDays, newId, nowIST, todayIST } from "@/lib/time";
import type { LaundryOrder, Stay } from "@/lib/types";

export type LaundryResult =
  | { ok: true; order: Pick<LaundryOrder, "reference" | "roomName" | "guestName" | "phone" | "items" | "note" | "createdAt"> }
  | { ok: false; error: string };

// Best-effort brake on abuse of this intentionally password-free page.
const hits = new Map<string, number[]>();
async function rateLimited(): Promise<boolean> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const recent = (hits.get(ip) ?? []).filter((t) => Date.now() - t < 3_600_000);
  if (recent.length >= 20) return true;
  hits.set(ip, [...recent, Date.now()]);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.some((t) => Date.now() - t < 3_600_000)) hits.delete(k);
  }
  return false;
}

export async function submitLaundry(input: LaundryInput): Promise<LaundryResult> {
  if (await rateLimited()) return { ok: false, error: "Too many entries from this phone. Please wait and try again." };
  const rooms = await getRooms();
  const checked = validateLaundryInput(input, rooms.map((r) => r.id));
  if (!checked.ok) return checked;
  const room = rooms.find((r) => r.id === checked.value.roomId)!;

  return withSerial("laundry-public", async () => {
    const now = nowIST().dt;
    // Double-tap / retry guard: the identical pickup from the same phone
    // within 10 minutes returns the first entry instead of a second one.
    const digits = (v: string) => v.replace(/\D/g, "");
    const recent = (await getLaundryOrders()).find(
      (o) =>
        o.roomId === room.id &&
        digits(o.phone) === digits(checked.value.phone) &&
        JSON.stringify(o.items) === JSON.stringify(checked.value.items) &&
        o.createdAt >= addMinutes(now, -10),
    );
    if (recent) {
      return {
        ok: true as const,
        order: {
          reference: recent.reference, roomName: recent.roomName, guestName: recent.guestName,
          phone: recent.phone, items: recent.items, note: recent.note, createdAt: recent.createdAt,
        },
      };
    }
    const candidates = (await getBookingsEndingFrom(addDays(todayIST(), -3))).filter(
      (b) => b.status === "confirmed" && b.rooms.some((r) => r.roomId === room.id),
    );
    let matchedId: string | null = null;
    for (const booking of candidates) {
      const stay = await db.get<Stay>("stays", booking.id);
      if (isCurrentBooking(booking, stay, now)) {
        matchedId = booking.id;
        break;
      }
    }
    const id = newId();
    const order: LaundryOrder = {
      id,
      reference: `RR-L-${id.slice(0, 6).toUpperCase()}`,
      roomId: room.id,
      roomName: room.name,
      guestName: checked.value.guestName,
      phone: checked.value.phone,
      items: checked.value.items,
      note: checked.value.note,
      bookingId: matchedId,
      matched: Boolean(matchedId),
      status: "new",
      billAmount: null,
      createdAt: now,
      updatedAt: now,
      completedAt: null,
    };
    await db.put("laundryOrders", order.id, order);
    revalidatePath("/admin", "layout");
    return {
      ok: true,
      order: {
        reference: order.reference,
        roomName: order.roomName,
        guestName: order.guestName,
        phone: order.phone,
        items: order.items,
        note: order.note,
        createdAt: order.createdAt,
      },
    };
  });
}
