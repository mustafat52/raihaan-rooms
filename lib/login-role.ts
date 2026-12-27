import { createHash, timingSafeEqual } from "node:crypto";

export type LoginRole = "admin" | "staff";

const digest = (value: string) => createHash("sha256").update(value).digest();
// Compared against when a role password is not configured, so both checks
// always run the same constant-time comparison and timing does not reveal
// which role is set up.
const DUMMY = digest("raihaan-rooms-unconfigured-password");

function matches(input: string, expected: string | null): boolean {
  const ok = timingSafeEqual(digest(input), expected ? digest(expected) : DUMMY);
  return Boolean(expected) && ok;
}

/**
 * One password decides the role: the owner's password opens admin, the staff
 * password opens staff. Both comparisons always run. If the two passwords
 * were accidentally set to the same value, admin takes precedence — they
 * must be different (see .env.example).
 */
export function resolveLoginRole(
  input: string,
  adminPassword: string | null,
  staffPassword: string | null,
): LoginRole | null {
  const isAdmin = matches(input, adminPassword);
  const isStaff = matches(input, staffPassword);
  if (isAdmin) return "admin";
  if (isStaff) return "staff";
  return null;
}
