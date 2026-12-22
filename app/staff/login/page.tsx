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
    <main className="flush grid min-h-svh place-items-center bg-ink px-5 py-10 text-white">
      <div className="w-full max-w-sm">
        <ArchMark className="h-14 w-10 text-brass" />
        <h1 className="mt-6 text-5xl">Raihan Rooms</h1>
        <p className="mt-2 text-white/70">Staff app. See who is arriving and leaving, and record guests.</p>
        <StaffLoginForm />
      </div>
    </main>
  );
}
