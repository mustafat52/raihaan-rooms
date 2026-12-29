import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { getConfirmationMessageSettings } from "@/lib/data";
import MessageSettingsManager from "@/components/admin/MessageSettingsManager";
import { PageTitle } from "@/components/admin/Bits";

export const metadata: Metadata = { title: "Message settings" };
export const dynamic = "force-dynamic";

export default async function MessageSettingsPage() {
  // Authenticate before loading settings so nothing private can enter an
  // unauthenticated RSC payload through parallel layout/page rendering.
  await requireAdmin();
  const settings = await getConfirmationMessageSettings();
  return (
    <div className="mx-auto max-w-6xl">
      <PageTitle title="Message settings" />
      <p className="-mt-2 mb-5 max-w-2xl text-sm leading-relaxed text-[#5f6459]">
        Staff numbers and links shown at the end of every confirmed-booking WhatsApp message.
      </p>
      <MessageSettingsManager initial={settings} />
    </div>
  );
}
