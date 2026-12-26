import { LogOut } from "lucide-react";
import { staffLogout } from "@/app/staff/actions";
import StaffNav from "./StaffNav";

export default function StaffShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="ops min-h-svh">
      <header className="sticky top-0 z-30 border-b border-[#d9d1bf] bg-[#fffdf7] px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 md:max-w-4xl">
          <div className="min-w-0">
            <p className="property-name truncate text-xl leading-none">Raihan Rooms</p>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7a7e72]">Staff · Rooms & guests</p>
          </div>
          <form action={staffLogout}>
            <button aria-label="Sign out" className="grid h-11 w-11 place-items-center rounded-lg text-[#454a40] hover:bg-[#faf6ea]">
              <LogOut size={19} aria-hidden />
            </button>
          </form>
        </div>
      </header>
      <main className="flush mx-auto max-w-3xl px-4 pb-28 pt-5 md:max-w-4xl md:pt-7">{children}</main>
      <StaffNav />
    </div>
  );
}
