import { LogOut } from "lucide-react";
import { staffLogout } from "@/app/staff/actions";
import ArchMark from "@/components/ArchMark";
import StaffNav from "./StaffNav";

export default function StaffShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-svh bg-paper">
      <header className="sticky top-0 z-30 bg-ink px-4 pb-2.5 pt-[max(0.625rem,env(safe-area-inset-top))] text-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ArchMark className="h-6 w-[1.125rem] text-brass" />
            <p className="font-display text-xl leading-none">Raihan Rooms <span className="font-sans text-sm text-white/60">Staff</span></p>
          </div>
          <form action={staffLogout}>
            <button aria-label="Sign out" className="grid h-11 w-11 place-items-center rounded-full text-white/70 hover:bg-white/10">
              <LogOut size={20} aria-hidden />
            </button>
          </form>
        </div>
      </header>
      <main className="flush mx-auto max-w-3xl px-4 pb-28 pt-6">{children}</main>
      <StaffNav />
    </div>
  );
}
