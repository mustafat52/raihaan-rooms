import type { Metadata, Viewport } from "next";
import "@fontsource/young-serif/400.css";
import "@fontsource-variable/hanken-grotesk/index.css";
import "@fontsource/amiri/arabic-400.css";
import "./globals.css";
import { BookingProvider } from "@/lib/booking-context";
import SiteHeader from "@/components/SiteHeader";
import SiteFooter from "@/components/SiteFooter";
import RequestBar from "@/components/RequestBar";
import BudgetFab from "@/components/BudgetFab";
import SiteChrome from "@/components/SiteChrome";

export const metadata: Metadata = {
  title: {
    default: "Raihan Rooms, Surat | Rooms close to Mazaar e Saifee",
    template: "%s | Raihan Rooms, Surat",
  },
  description:
    "Simple, clean rooms in Begampura, Surat. Choose a room, send your request on WhatsApp, and we'll confirm with you directly.",
};

export const viewport: Viewport = {
  themeColor: "#12213b",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <BookingProvider>
          <SiteChrome header={<SiteHeader />} footer={<SiteFooter />} bar={<><RequestBar /><BudgetFab /></>}>
            {children}
          </SiteChrome>
        </BookingProvider>
      </body>
    </html>
  );
}
