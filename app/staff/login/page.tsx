import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

/** Old staff login address. There is one sign-in page now: /login. */
export default function OldStaffLoginPage() {
  redirect("/login");
}
