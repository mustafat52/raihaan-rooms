import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { getLaundryOrders } from "@/lib/data";
import { PageTitle } from "@/components/admin/Bits";
import LaundryManager from "@/components/admin/LaundryManager";

export const metadata: Metadata = { title: "Laundry" };
export const dynamic = "force-dynamic";

export default async function LaundryPage() {
  await requireAdmin();
  const orders = await getLaundryOrders();
  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle title="Laundry" />
      <p className="-mt-2 mb-5 max-w-2xl text-sm leading-relaxed text-[#5f6459]">
        Entries saved by the laundry person from <span className="font-semibold text-[#34382f]">/laundary</span>. Add the bill amount, mark the work completed, then send the same receipt to the guest on WhatsApp.
      </p>
      <LaundryManager initial={orders} />
    </div>
  );
}
