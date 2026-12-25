import { isAdmin } from "@/lib/auth";
import { getBookings, getRooms } from "@/lib/data";
import { datePart, isValidMonth, todayIST } from "@/lib/time";

export const dynamic = "force-dynamic";

const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

/** Downloads the month's bookings as a CSV the owner can open in Excel/Sheets. */
export async function GET(req: Request) {
  if (!(await isAdmin())) return new Response("Sign in first", { status: 401 });
  const m = new URL(req.url).searchParams.get("m") ?? "";
  const ym = isValidMonth(m) ? m : todayIST().slice(0, 7);

  const [bookings, rooms] = await Promise.all([getBookings(), getRooms()]);
  const nameOf = (id: string) => rooms.find((r) => r.id === id)?.name ?? id;
  const rows = bookings
    .filter((b) => datePart(b.start).startsWith(ym))
    .sort((a, b) => a.start.localeCompare(b.start));

  const header = [
    "Guest", "Phone", "ITS", "City", "Status", "Rooms", "Check-in", "Check-out",
    "Adults", "Children", "Total (INR)", "Advance (INR)", "Balance (INR)", "Notes",
  ];
  const lines = [header.map(cell).join(",")];
  for (const b of rows) {
    const total = b.rooms.reduce((s, r) => s + (r.amount ?? 0), 0);
    lines.push(
      [
        b.name, b.phone, b.its, b.city, b.status,
        b.rooms.map((r) => nameOf(r.roomId)).join("; "),
        b.start.replace("T", " "), b.end.replace("T", " "),
        b.adults, b.children, total, b.advance, Math.max(0, total - b.advance), b.notes,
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
