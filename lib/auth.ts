import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHmac, timingSafeEqual } from "node:crypto";
import { ADMIN } from "./admin-config";
import { resolveLoginRole, type LoginRole } from "./login-role";

export type { LoginRole };

const COOKIE = "raihan_admin";
const STAFF_COOKIE = "raihan_staff";
const PROD = process.env.NODE_ENV === "production";

function secret(): string | null {
  const s = process.env.SESSION_SECRET;
  if (s && s.length >= 16) return s;
  return PROD ? null : "dev-only-secret-change-me-please";
}

const sign = (payload: string, s: string) => createHmac("sha256", s).update(payload).digest("hex");

// ---------- one sign-in page, the password decides the role ----------
// /login is the only login page. The owner's password creates an admin
// session and lands on /admin; the staff password creates a staff session
// and lands on /staff. The two passwords must be different — if they were
// set to the same value, admin takes precedence (see lib/login-role.ts).

const adminPassword = () => process.env.ADMIN_PASSWORD ?? (PROD ? null : "raihan");
const staffPassword = () => process.env.STAFF_PASSWORD ?? (PROD ? null : "staff");

/** True when at least one role password is available to sign in with. */
export function anyPasswordConfigured(): boolean {
  return Boolean(adminPassword() || staffPassword());
}

/** Which role this password belongs to, or null. Never reveals which check failed. */
export function loginRoleFor(input: string): LoginRole | null {
  return resolveLoginRole(input, adminPassword(), staffPassword());
}

// Session cookies live at path "/" so the single /login page can see an
// existing session and send the person straight to their panel. The role
// is still decided by which signed cookie it is — an admin cookie never
// opens /staff and a staff cookie never opens /admin. Older sessions were
// scoped to /admin and /staff; logout clears those paths too.

export async function createSession() {
  const s = secret();
  if (!s) throw new Error("SESSION_SECRET is not set on the server.");
  const exp = String(Date.now() + ADMIN.sessionDays * 86_400_000);
  (await cookies()).set(COOKIE, `${exp}.${sign(exp, s)}`, {
    httpOnly: true,
    secure: PROD,
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN.sessionDays * 86_400,
  });
}

export async function destroySession() {
  const jar = await cookies();
  jar.delete({ name: COOKIE, path: "/" });
  jar.delete({ name: COOKIE, path: "/admin" });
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
  if (!(await isAdmin())) redirect("/login");
}

// Best-effort brake on password guessing (per server instance). One bucket
// for the single login page: guesses at either password count together.
const fails = new Map<string, { n: number; t: number }>();
const WINDOW = 15 * 60_000;

async function clientKey() {
  const h = await headers();
  return `login:${(h.get("x-forwarded-for") ?? "local").split(",")[0].trim()}`;
}

export async function loginBlocked(): Promise<boolean> {
  const f = fails.get(await clientKey());
  return Boolean(f && Date.now() - f.t < WINDOW && f.n >= 5);
}

export async function recordLogin(success: boolean) {
  const k = await clientKey();
  if (success) return void fails.delete(k);
  const f = fails.get(k);
  fails.set(k, f && Date.now() - f.t < WINDOW ? { n: f.n + 1, t: Date.now() } : { n: 1, t: Date.now() });
}

// ---------- staff session (the person at the property) ----------
// A separate password and cookie from the owner's. It only opens /staff, never /admin.

export async function createStaffSession() {
  const s = secret();
  if (!s) throw new Error("SESSION_SECRET is not set on the server.");
  const exp = String(Date.now() + ADMIN.sessionDays * 86_400_000);
  (await cookies()).set(STAFF_COOKIE, `${exp}.${sign(`staff.${exp}`, s)}`, {
    httpOnly: true,
    secure: PROD,
    sameSite: "lax",
    path: "/",
    maxAge: ADMIN.sessionDays * 86_400,
  });
}

export async function destroyStaffSession() {
  const jar = await cookies();
  jar.delete({ name: STAFF_COOKIE, path: "/" });
  jar.delete({ name: STAFF_COOKIE, path: "/staff" });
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
  if (!(await isStaff())) redirect("/login");
}
