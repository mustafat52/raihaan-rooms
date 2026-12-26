import type { Metadata } from "next";
import { getExpenses, getRooms } from "@/lib/data";
import { todayIST } from "@/lib/time";
import ExpensesManager from "@/components/admin/ExpensesManager";
import { PageTitle } from "@/components/admin/Bits";

export const metadata: Metadata = { title: "Expenses" };

export default async function ExpensesPage() {
  const [expenses, rooms] = await Promise.all([getExpenses(), getRooms()]);
  return (
    <div>
      <PageTitle title="Expenses" />
      <p className="-mt-3 mb-5 max-w-2xl text-sm text-[#5f6459]">Repairs, housekeeping, utilities and supplies — for one room or the whole property.</p>
      <ExpensesManager expenses={expenses} rooms={rooms.map((r) => ({ id: r.id, name: r.name }))} today={todayIST()} />
    </div>
  );
}
