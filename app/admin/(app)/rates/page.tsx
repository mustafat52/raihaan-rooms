import type { Metadata } from "next";
import { getRooms, getRules } from "@/lib/data";
import { todayIST } from "@/lib/time";
import RatesManager from "@/components/admin/RatesManager";
import { PageTitle } from "@/components/admin/Bits";

export const metadata: Metadata = { title: "Prices" };

export default async function RatesPage() {
  const [rooms, rules] = await Promise.all([getRooms(), getRules()]);
  return (
    <div className="mx-auto max-w-3xl">
      <PageTitle title="Prices" />
      <RatesManager rooms={rooms} rules={rules} today={todayIST()} />
    </div>
  );
}
