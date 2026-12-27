import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { isAdmin, isStaff } from "@/lib/auth";
import LoginForm from "@/components/LoginForm";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/**
 * The single sign-in page for owner and staff. Already signed in with one
 * role goes straight to that panel; signed in with both (possible when the
 * owner also tested the staff side) gets a plain choice instead of a loop.
 */
export default async function LoginPage() {
  const [admin, staff] = await Promise.all([isAdmin(), isStaff()]);
  if (admin && !staff) redirect("/admin");
  if (staff && !admin) redirect("/staff");

  return (
    <main className="ops flush grid min-h-svh place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <p className="property-name text-3xl leading-none">Raihan Rooms</p>
        <h1 className="mt-5 text-xl">Sign in</h1>
        {admin && staff ? (
          <>
            <p className="mt-1 text-sm leading-relaxed text-[#5f6459]">
              You are signed in as both owner and staff on this device. Where do you want to go?
            </p>
            <div className="mt-5 grid gap-2">
              <Link
                href="/admin"
                className="flex min-h-12 items-center justify-center rounded-lg border border-[#22251f] bg-[#22251f] px-4 font-semibold text-white hover:bg-[#34382f]"
              >
                Continue as owner
              </Link>
              <Link
                href="/staff"
                className="flex min-h-12 items-center justify-center rounded-lg border border-[#c9bfa6] bg-white px-4 font-semibold text-[#22251f] hover:bg-[#faf6ea]"
              >
                Continue as staff
              </Link>
            </div>
          </>
        ) : (
          <>
            <p className="mt-1 text-sm leading-relaxed text-[#5f6459]">
              Enter your password — we&rsquo;ll take you to the right place.
            </p>
            <LoginForm />
          </>
        )}
      </div>
    </main>
  );
}
