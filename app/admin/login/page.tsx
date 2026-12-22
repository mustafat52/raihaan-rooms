import type { Metadata } from "next";
import { redirect } from "next/navigation";
import ArchMark from "@/components/ArchMark";
import { isAdmin } from "@/lib/auth";
import LoginForm from "@/components/admin/LoginForm";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await isAdmin()) redirect("/admin");
  return (
    <main className="flush grid min-h-svh place-items-center bg-ink px-5 py-10 text-white">
      <div className="w-full max-w-sm">
        <ArchMark className="h-14 w-10 text-brass" />
        <h1 className="mt-6 text-5xl">Raihan Rooms</h1>
        <p className="mt-2 text-white/70">Owner app. Sign in to manage bookings, dates and prices.</p>
        <LoginForm />
      </div>
    </main>
  );
}
