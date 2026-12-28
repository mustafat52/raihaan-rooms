import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { getWifiRequests } from "@/lib/data";
import { PageTitle } from "@/components/admin/Bits";
import WifiManager from "@/components/admin/WifiManager";

export const metadata: Metadata = { title: "Wi-Fi requests" };
export const dynamic = "force-dynamic";

export default async function WifiPage() {
  await requireAdmin();
  const requests = await getWifiRequests();
  return (
    <div className="mx-auto max-w-4xl">
      <PageTitle title="Wi-Fi" />
      <p className="-mt-2 mb-5 max-w-2xl text-sm leading-relaxed text-[#5f6459]">
        Requests raised by staff for guests in house. Each request keeps the room number and the guest names and phone numbers recorded at that time.
      </p>
      <WifiManager initial={requests} />
    </div>
  );
}
