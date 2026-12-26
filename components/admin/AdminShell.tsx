import Link from "next/link";
import { LogOut, Plus } from "lucide-react";
import { logout } from "@/app/admin/actions";
import { fatemiLabel } from "@/lib/fatemi";
import { fmtDate, todayIST } from "@/lib/time";
import AdminNav from "./AdminNav";

export default function AdminShell({ children }: { children: React.ReactNode }) {
  const today = todayIST();
  return (
    <div className="ops min-h-svh md:pl-60">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-[#d9d1bf] bg-[#fffdf7] px-3 py-5 md:flex">
        <div className="border-b border-[#d9d1bf] px-3 pb-4">
          <p className="property-name text-[1.45rem] leading-none">Raihan Rooms</p>
          <p className="mt-1.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#7a7e72]">Front desk · Owner</p>
        </div>
        <div className="mt-5 flex-1 overflow-y-auto">
          <AdminNav variant="side" />
        </div>
        <form action={logout} className="border-t border-[#d9d1bf] pt-3">
          <button className="flex min-h-11 w-full items-center gap-2.5 rounded-lg px-3 text-sm font-medium text-[#454a40] hover:bg-[#faf6ea] hover:text-[#22251f]">
            <LogOut size={17} aria-hidden /> Sign out
          </button>
        </form>
      </aside>

      <header className="sticky top-0 z-30 border-b border-[#d9d1bf] bg-[#fffdf7] px-4 pb-2 pt-[max(0.5rem,env(safe-area-inset-top))] md:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="property-name truncate text-xl leading-none">Raihan Rooms</p>
            <p className="mt-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#7a7e72]">Front desk · Owner</p>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <Link
              href="/admin/bookings/new"
              aria-label="New booking"
              className="grid h-11 w-11 place-items-center rounded-lg border border-[#22251f] bg-[#22251f] text-white"
            >
              <Plus size={20} aria-hidden />
            </Link>
            <form action={logout}>
              <button aria-label="Sign out" className="grid h-11 w-11 place-items-center rounded-lg text-[#454a40] hover:bg-[#faf6ea]">
                <LogOut size={19} aria-hidden />
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="sticky top-0 z-20 hidden border-b border-[#d9d1bf] bg-[#f3efe5]/95 px-8 py-2.5 md:block">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 text-sm">
          <p className="text-[#5f6459]">
            <span className="font-semibold text-[#22251f]">{fmtDate(today, "long")}</span>
            <span aria-hidden> · </span>
            {fatemiLabel(today)}
          </p>
          <Link
            href="/admin/bookings/new"
            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-[#22251f] bg-[#22251f] px-3.5 font-semibold text-white hover:bg-[#34382f]"
          >
            <Plus size={16} aria-hidden /> New booking
          </Link>
        </div>
      </div>

      <main className="flush mx-auto max-w-6xl px-4 pb-28 pt-5 md:px-8 md:pb-12 md:pt-7">{children}</main>
      <AdminNav variant="bottom" />
    </div>
  );
}
