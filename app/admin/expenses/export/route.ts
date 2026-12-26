import { isAdmin } from "@/lib/auth";
import { getExpenses, getRooms } from "@/lib/data";
import { isValidMonth } from "@/lib/time";

export const dynamic = "force-dynamic";

const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;

/** Downloads expenses as CSV. With ?m=YYYY-MM only that month; otherwise all expenses. */
export async function GET(req: Request) {
  if (!(await isAdmin())) return new Response("Sign in first", { status: 401 });
  const m = new URL(req.url).searchParams.get("m") ?? "";
  const ym = isValidMonth(m) ? m : "";
  const [expenses, rooms] = await Promise.all([getExpenses(), getRooms()]);
  const nameOf = (id: string | null) => (id ? rooms.find((r) => r.id === id)?.name ?? id : "Whole property");
  const rows = expenses
    .filter((e) => !ym || e.date.startsWith(ym))
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  const header = ["Date", "Category", "Room", "Amount (INR)", "Paid to", "Paid by", "Note"];
  const lines = [header.map(cell).join(",")];
  for (const e of rows) {
    lines.push([e.date, e.category, nameOf(e.roomId), e.amount, e.paidTo, e.method, e.note].map(cell).join(","));
  }
  return new Response(lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="raihan-rooms-expenses${ym ? `-${ym}` : ""}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
