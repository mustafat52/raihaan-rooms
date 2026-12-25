// All admin dates are India time, whatever timezone the server runs in (Vercel runs in UTC).
const TZ = "Asia/Kolkata";

export function nowIST() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const g = (t: string) => parts.find((p) => p.type === t)?.value ?? "00";
  const date = `${g("year")}-${g("month")}-${g("day")}`;
  const time = `${g("hour")}:${g("minute")}`;
  return { date, time, dt: `${date}T${time}`, hour: Number(g("hour")) };
}

export const todayIST = () => nowIST().date;

export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Whole days from a to b (b minus a). */
export function diffDays(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86_400_000);
}

export const weekdayOf = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();
export const datePart = (dt: string) => dt.slice(0, 10);
export const timePart = (dt: string) => dt.slice(11, 16);
export const joinDT = (date: string, time: string) => `${date}T${time}`;

export function monthDates(ym: string): string[] {
  const [y, m] = ym.split("-").map(Number);
  const n = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return Array.from({ length: n }, (_, i) => `${ym}-${String(i + 1).padStart(2, "0")}`);
}

export function shiftMonth(ym: string, delta: number): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
}

export function monthLabel(ym: string): string {
  return new Date(`${ym}-01T12:00:00Z`).toLocaleDateString("en-IN", {
    timeZone: "UTC",
    month: "long",
    year: "numeric",
  });
}

export function fmtDate(iso: string, style: "short" | "long" | "day" = "short"): string {
  if (!iso) return "";
  const d = new Date(`${iso}T12:00:00Z`);
  const opts: Intl.DateTimeFormatOptions =
    style === "long"
      ? { weekday: "long", day: "numeric", month: "long", year: "numeric" }
      : style === "day"
        ? { weekday: "short", day: "numeric", month: "short" }
        : { day: "numeric", month: "short" };
  return d.toLocaleDateString("en-IN", { timeZone: "UTC", ...opts });
}

export function fmtTime(hhmm: string): string {
  if (!hhmm) return "";
  const [h, m] = hhmm.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h >= 12 ? "pm" : "am"}`;
}

export const fmtDT = (dt: string) => `${fmtDate(datePart(dt))}, ${fmtTime(timePart(dt))}`;

export function money(n: number | null | undefined): string {
  return n == null ? "-" : `₹${Math.round(n).toLocaleString("en-IN")}`;
}

export const newId = () => crypto.randomUUID().replace(/-/g, "").slice(0, 10);

export const DT_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** True only for a real calendar date (rejects 2026-02-31, 2026-13-01, ...). */
export function isValidDate(iso: string): boolean {
  if (!DATE_RE.test(iso)) return false;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

/** True only for a real date with a real time (rejects 2026-02-31T25:99). */
export function isValidDT(dt: string): boolean {
  if (!DT_RE.test(dt)) return false;
  const [date, time] = dt.split("T");
  const [h, m] = time.split(":").map(Number);
  return isValidDate(date) && h >= 0 && h <= 23 && m >= 0 && m <= 59;
}

export const isValidMonth = (ym: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(ym);
