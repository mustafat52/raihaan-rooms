import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isStaff } from "@/lib/auth";
import StaffLoginForm from "@/components/staff/StaffLoginForm";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function StaffLoginPage() {
  if (await isStaff()) redirect("/staff");
  return (
    <main className="ops flush grid min-h-svh place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <p className="property-name text-3xl leading-none">Raihan Rooms</p>
        <h1 className="mt-5 text-xl">Staff sign in</h1>
        <p className="mt-1 text-sm leading-relaxed text-[#5f6459]">Arrivals, departures, cleaning, guest records and payment balances.</p>
        <StaffLoginForm />
      </div>
    </main>
  );
}
