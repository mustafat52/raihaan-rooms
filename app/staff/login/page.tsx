import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ArchMark from "@/components/ArchMark";
import { isStaff } from "@/lib/auth";
import StaffLoginForm from "@/components/staff/StaffLoginForm";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function StaffLoginPage() {
  if (await isStaff()) redirect("/staff");
  return (
    <main className="navy-panel flush relative grid min-h-svh place-items-center overflow-hidden px-5 py-10 text-white">
      <div className="pointer-events-none absolute -right-24 -top-32 h-80 w-80 rounded-full bg-brass/20 blur-3xl" aria-hidden /><div className="relative w-full max-w-md">
        <span className="arch grid h-20 w-14 place-items-center bg-white/[0.06] ring-1 ring-inset ring-brass/40"><ArchMark className="mt-2 h-12 w-8 text-brass" /></span>
        <h1 className="mt-7 text-6xl">Raihan Rooms</h1>
        <p className="mt-2 text-white/70">Staff app. See who is arriving and leaving, and record guests.</p>
        <StaffLoginForm />
      </div>
    </main>
  );
}
