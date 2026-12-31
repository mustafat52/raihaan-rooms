import { isAdmin } from "@/lib/auth";
import { getBookings, getPayments, getRooms } from "@/lib/data";
import { paymentSummary } from "@/lib/payments";
import { datePart, isValidMonth, todayIST } from "@/lib/time";

export const dynamic = "force-dynamic";

// Quote every cell, and neutralise spreadsheet formulas in guest-typed
// text (a name starting with = + - or @ must never run in Excel/Sheets).
const cell = (v: string | number) => {
  const s = String(v);
  const safe = typeof v === "string" && /^\s*[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

/** Downloads the month's bookings as a CSV the owner can open in Excel/Sheets. */
export async function GET(req: Request) {
  if (!(await isAdmin())) return new Response("Sign in first", { status: 401 });
  const m = new URL(req.url).searchParams.get("m") ?? "";
  const ym = isValidMonth(m) ? m : todayIST().slice(0, 7);

  const [bookings, rooms, payments] = await Promise.all([getBookings(), getRooms(), getPayments()]);
  const nameOf = (id: string) => rooms.find((r) => r.id === id)?.name ?? id;
  const rows = bookings
    .filter((b) => datePart(b.start).startsWith(ym))
    .sort((a, b) => a.start.localeCompare(b.start));

  const header = [
    "Guest", "Phone", "ITS", "City", "Status", "Rooms", "Check-in", "Check-out",
    "Adults", "Children", "Room total (INR)", "Received (INR)", "Balance (INR)", "Payment status",
    "Cancellation reason", "Cancellation charge (INR)", "Refund (INR)", "Refund status", "Refund method", "Refund date", "Notes",
  ];
  const lines = [header.map(cell).join(",")];
  for (const b of rows) {
    const summary = paymentSummary(b, payments);
    const c = b.status === "cancelled" ? b.cancellation : null;
    lines.push(
      [
        b.name, b.phone, b.its, b.city, b.status,
        b.rooms.map((r) => nameOf(r.roomId)).join("; "),
        b.start.replace("T", " "), b.end.replace("T", " "),
        b.adults, b.children,
        c ? (c.totalSnapshot ?? "") : (summary.total ?? ""),
        c ? c.receivedSnapshot : summary.received,
        b.status === "cancelled" ? "" : (summary.balance ?? ""),
        b.status === "cancelled" ? "cancelled" : summary.status,
        c?.reason ?? "", c?.charge ?? "", c?.refundAmount ?? "", c?.refundStatus ?? "",
        c?.refundMethod ?? "", c?.refundDate ?? "", b.notes,
      ]
        .map(cell)
        .join(","),
    );
  }
  return new Response(lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="raihan-rooms-${ym}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
