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
      <p className="-mt-4 mb-6 max-w-2xl text-slate">Repairs, housekeeping, utilities and supplies — for one room or the whole property.</p>
      <ExpensesManager expenses={expenses} rooms={rooms.map((r) => ({ id: r.id, name: r.name }))} today={todayIST()} />
    </div>
  );
}
