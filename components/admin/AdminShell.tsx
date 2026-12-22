import { LogOut } from "lucide-react";
import { logout } from "@/app/admin/actions";
import ArchMark from "@/components/ArchMark";
import AdminNav from "./AdminNav";

export default function AdminShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-svh bg-paper md:pl-60">
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col bg-ink p-5 text-white md:flex">
        <div className="mb-10 flex items-center gap-3">
          <ArchMark className="h-9 w-7 text-brass" />
          <div>
            <p className="font-display text-xl leading-none">Raihan Rooms</p>
            <p className="mt-1 text-xs text-white/55">Owner app</p>
          </div>
        </div>
        <AdminNav variant="side" />
        <form action={logout} className="mt-auto">
          <button className="flex min-h-11 w-full items-center gap-2 rounded-xl px-3 text-sm text-white/65 hover:bg-white/10 hover:text-white">
            <LogOut size={18} aria-hidden /> Sign out
          </button>
        </form>
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between bg-ink px-4 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] text-white md:hidden">
        <div className="flex items-center gap-2.5">
          <ArchMark className="h-6 w-[1.125rem] text-brass" />
          <p className="font-display text-xl leading-none">Raihan Rooms</p>
        </div>
        <form action={logout}>
          <button aria-label="Sign out" className="grid h-11 w-11 place-items-center rounded-full text-white/70 hover:bg-white/10">
            <LogOut size={20} aria-hidden />
          </button>
        </form>
      </header>

      <main className="flush mx-auto max-w-4xl px-4 pb-32 pt-6 md:px-8 md:pb-12 md:pt-10">{children}</main>

      <AdminNav variant="bottom" />
    </div>
  );
}
