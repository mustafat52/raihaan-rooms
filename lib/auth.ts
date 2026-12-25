import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { ADMIN } from "./admin-config";

const COOKIE = "raihan_admin";
const PROD = process.env.NODE_ENV === "production";

function secret(): string | null {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 16) return s;
  return PROD ? null : "dev-only-secret-change-me-please";
}

const sign = (payload: string, s: string) => createHmac("sha256", s).update(payload).digest("hex");

export function passwordConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD) || !PROD;
}

export function passwordOk(input: string): boolean {
  const expected = process.env.ADMIN_PASSWORD ?? (PROD ? null : "raihan");
  if (!expected) return false;
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export async function createSession() {
  const s = secret();
  if (!s) throw new Error("SESSION_SECRET is not set on the server.");
  const exp = String(Date.now() + ADMIN.sessionDays * 86_400_000);
  (await cookies()).set(COOKIE, `${exp}.${sign(exp, s)}`, {
    httpOnly: true,
    secure: PROD,
    sameSite: "lax",
    path: "/admin",
    maxAge: ADMIN.sessionDays * 86_400,
  });
}

export async function destroySession() {
  (await cookies()).delete({ name: COOKIE, path: "/admin" });
}

export async function isAdmin(): Promise<boolean> {
  const s = secret();
  if (!s) return false;
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig) return false;
  const want = sign(exp, s);
  if (sig.length !== want.length) return false;
  return timingSafeEqual(Buffer.from(sig), Buffer.from(want)) && Number(exp) > Date.now();
}

export async function requireAdmin() {
  if (!(await isAdmin())) redirect("/admin/login");
}

// Best-effort brake on password guessing (per server instance).
const fails = new Map<string, { n: number; t: number }>();
const WINDOW = 15 * 60_000;

async function clientKey() {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? "local").split(",")[0].trim();
}

export async function loginBlocked(scope: "admin" | "staff" = "admin"): Promise<boolean> {
  const f = fails.get(`${scope}:${await clientKey()}`);
  return Boolean(f && Date.now() - f.t < WINDOW && f.n >= 5);
}

export async function recordLogin(success: boolean, scope: "admin" | "staff" = "admin") {
  const k = `${scope}:${await clientKey()}`;
  if (success) return void fails.delete(k);
  const f = fails.get(k);
  fails.set(k, f && Date.now() - f.t < WINDOW ? { n: f.n + 1, t: Date.now() } : { n: 1, t: Date.now() });
}

// ---------- staff sign-in (the person at the property) ----------
// A separate password and cookie from the owner's. It only opens /staff, never /admin.

const STAFF_COOKIE = "raihan_staff";

export const staffPasswordConfigured = () => Boolean(process.env.STAFF_PASSWORD) || !PROD;

export function staffPasswordOk(input: string): boolean {
  const expected = process.env.STAFF_PASSWORD ?? (PROD ? null : "staff");
  if (!expected) return false;
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

export async function createStaffSession() {
  const s = secret();
  if (!s) throw new Error("SESSION_SECRET is not set on the server.");
  const exp = String(Date.now() + ADMIN.sessionDays * 86_400_000);
  (await cookies()).set(STAFF_COOKIE, `${exp}.${sign(`staff.${exp}`, s)}`, {
    httpOnly: true,
    secure: PROD,
    sameSite: "lax",
    path: "/staff",
    maxAge: ADMIN.sessionDays * 86_400,
  });
}

export async function destroyStaffSession() {
  (await cookies()).delete({ name: STAFF_COOKIE, path: "/staff" });
}

export async function isStaff(): Promise<boolean> {
  const s = secret();
  if (!s) return false;
  const token = (await cookies()).get(STAFF_COOKIE)?.value;
  if (!token) return false;
  const [exp, sig] = token.split(".");
  if (!exp || !sig) return false;
  const want = sign(`staff.${exp}`, s);
  if (sig.length !== want.length) return false;
  return timingSafeEqual(Buffer.from(sig), Buffer.from(want)) && Number(exp) > Date.now();
}

export async function requireStaff() {
  if (!(await isStaff())) redirect("/staff/login");
}
