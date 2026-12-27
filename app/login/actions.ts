"use server";

import { redirect } from "next/navigation";
import {
  anyPasswordConfigured,
  createSession,
  createStaffSession,
  loginBlocked,
  loginRoleFor,
  recordLogin,
} from "@/lib/auth";

/**
 * The single sign-in. The password alone decides where the person lands:
 * owner's password -> admin session -> /admin, staff password -> staff
 * session -> /staff. A wrong password gets one generic message that does
 * not reveal which role was being tried.
 */
export async function login(
  _prev: { error?: string } | undefined,
  form: FormData,
): Promise<{ error?: string }> {
  if (!anyPasswordConfigured()) {
    return { error: "Sign-in is not set up on the server yet. Please ask the owner to check the hosting settings." };
  }
  if (await loginBlocked()) {
    return { error: "Too many wrong tries. Please wait 15 minutes and try again." };
  }
  const role = loginRoleFor(String(form.get("password") ?? ""));
  if (!role) {
    await recordLogin(false);
    return { error: "That password is not right." };
  }
  await recordLogin(true);
  try {
    if (role === "admin") await createSession();
    else await createStaffSession();
  } catch {
    return { error: "Could not sign in. Please try again." };
  }
  redirect(role === "admin" ? "/admin" : "/staff");
}
