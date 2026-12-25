import { LogOut } from "lucide-react";
import { staffLogout } from "@/app/staff/actions";
import ArchMark from "@/components/ArchMark";
import StaffNav from "./StaffNav";

export default function StaffShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-bg min-h-svh">
      <header className="navy-panel sticky top-0 z-30 border-b border-brass/25 px-4 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] shadow-[0_10px_28px_-14px_rgb(11_22_40/0.65)]">
        <div className="mx-auto flex max-w-3xl items-center justify-between md:max-w-4xl">
          <div className="flex items-center gap-3">
            <span className="arch grid h-11 w-9 shrink-0 place-items-center bg-white/[0.06] ring-1 ring-inset ring-brass/35">
              <ArchMark className="mt-1 h-7 w-[1.375rem] text-brass" />
            </span>
            <p className="flex items-center gap-2.5 font-display text-xl leading-none">
              Raihan Rooms
              <span className="rounded-full bg-brass/15 px-2 py-1 font-sans text-[10px] font-semibold uppercase tracking-[0.14em] text-brass ring-1 ring-inset ring-brass/35">
                Staff
              </span>
            </p>
          </div>
          <form action={staffLogout}>
            <button
              aria-label="Sign out"
              className="pressable grid h-11 w-11 place-items-center rounded-full text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline-brass"
            >
              <LogOut size={20} aria-hidden />
            </button>
          </form>
        </div>
      </header>
      <main className="flush mx-auto max-w-3xl px-4 pb-28 pt-6 md:max-w-4xl md:pt-10">{children}</main>
      <StaffNav />
    </div>
  );
}
