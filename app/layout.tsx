import type { Metadata, Viewport } from "next";
import "@fontsource/young-serif/400.css";
import "@fontsource-variable/hanken-grotesk/index.css";
import "@fontsource/amiri/arabic-400.css";
import "./globals.css";
import SiteChrome from "@/components/SiteChrome";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

export const metadata: Metadata = {
  ...(siteUrl ? { metadataBase: new URL(siteUrl) } : {}),
  title: {
    default: "Raihan Rooms, Surat | Rooms close to Mazaar e Saifee",
    template: "%s | Raihan Rooms, Surat",
  },
  description:
    "Family-run rooms in Begampura, Surat, moments from Mazaar e Saifee. Choose a room, send your request on WhatsApp, and we confirm with you directly.",
  openGraph: {
    title: "Raihan Rooms, Surat",
    description:
      "Simple, clean rooms in Begampura, Surat, close to Mazaar e Saifee. Send a request on WhatsApp and we confirm with you directly.",
    type: "website",
    locale: "en_IN",
    images: [{ url: "/hero.jpg", alt: "Raihan Rooms, Begampura, Surat" }],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#050d18",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SiteChrome>{children}</SiteChrome>
      </body>
    </html>
  );
}
