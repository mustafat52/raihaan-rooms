import type { Metadata, Viewport } from "next";
import RegisterSW from "@/components/admin/RegisterSW";

export const metadata: Metadata = {
  title: { default: "Raihan Admin", template: "%s | Raihan Admin" },
  description: "Bookings, calendar and prices for Raihan Rooms.",
  manifest: "/admin.webmanifest",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Raihan Admin", statusBarStyle: "default" },
  icons: {
    icon: "/admin-icons/icon-192.png",
    apple: "/admin-icons/apple-touch-icon.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#1f2733",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function AdminRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <RegisterSW />
    </>
  );
}
