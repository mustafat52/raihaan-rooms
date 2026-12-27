import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Old owner login address. There is one sign-in page now: /login. */
export default function OldAdminLoginPage() {
  redirect("/login");
}
