import { LogOut } from "lucide-react";
import { logout } from "@/app/admin/actions";
import ArchMark from "@/components/ArchMark";
import AdminNav from "./AdminNav";

export default function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-bg min-h-svh md:pl-72">
      <aside className="navy-panel fixed inset-y-0 left-0 hidden w-72 flex-col overflow-hidden border-r border-brass/20 p-5 shadow-raised md:flex">
        {/* Faint arch outlines drifting off the edge, echoing the mark. */}
        <span
          className="arch pointer-events-none absolute -right-20 top-28 h-72 w-48 border border-brass/10"
          aria-hidden
        />
        <span
          className="arch pointer-events-none absolute -right-12 top-40 h-72 w-48 border border-white/[0.05]"
          aria-hidden
        />
        <div className="relative mb-7 flex items-center gap-3.5 border-b border-white/10 pb-6">
          <span className="arch grid h-14 w-11 shrink-0 place-items-center bg-white/[0.06] shadow-[inset_0_1px_0_rgb(255_255_255/0.12)] ring-1 ring-inset ring-brass/35">
            <ArchMark className="mt-1.5 h-9 w-7 text-brass" />
          </span>
          <div className="min-w-0">
            <p className="font-display text-[1.4rem] leading-none">Raihan Rooms</p>
            <p className="mt-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-brass/85">
              Owner app
            </p>
          </div>
        </div>
        <div className="relative">
          <AdminNav variant="side" />
        </div>
        <form action={logout} className="relative mt-auto border-t border-white/10 pt-4">
          <button className="pressable flex min-h-11 w-full items-center gap-2.5 rounded-xl px-3 text-sm font-medium text-white/65 hover:bg-white/10 hover:text-white focus-visible:outline-brass">
            <LogOut size={18} aria-hidden /> Sign out
          </button>
        </form>
      </aside>

      <header className="navy-panel sticky top-0 z-30 flex items-center justify-between border-b border-brass/25 px-4 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] shadow-[0_10px_28px_-14px_rgb(11_22_40/0.65)] md:hidden">
        <div className="flex items-center gap-3">
          <span className="arch grid h-11 w-9 shrink-0 place-items-center bg-white/[0.06] ring-1 ring-inset ring-brass/35">
            <ArchMark className="mt-1 h-7 w-[1.375rem] text-brass" />
          </span>
          <div>
            <p className="font-display text-xl leading-none">Raihan Rooms</p>
            <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-brass/85">
              Owner app
            </p>
          </div>
        </div>
        <form action={logout}>
          <button
            aria-label="Sign out"
            className="pressable grid h-11 w-11 place-items-center rounded-full text-white/70 hover:bg-white/10 hover:text-white focus-visible:outline-brass"
          >
            <LogOut size={20} aria-hidden />
          </button>
        </form>
      </header>

      <main className="flush mx-auto max-w-6xl px-4 pb-32 pt-6 md:px-8 md:pb-14 md:pt-10">{children}</main>

      <AdminNav variant="bottom" />
    </div>
  );
}
