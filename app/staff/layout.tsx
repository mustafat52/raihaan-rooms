import type { Metadata, Viewport } from "next";
import RegisterSW from "@/components/admin/RegisterSW";

export const metadata: Metadata = {
  title: { default: "Raihan Staff", template: "%s | Raihan Staff" },
  description: "Arrivals, departures, guest records and payment balances for Raihan Rooms staff.",
  manifest: "/staff.webmanifest",
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: "Raihan Staff", statusBarStyle: "default" },
  icons: { icon: "/admin-icons/icon-192.png", apple: "/admin-icons/apple-touch-icon.png" },
};

export const viewport: Viewport = { themeColor: "#f3efe5", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function StaffRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <RegisterSW src="/staff-sw.js" scope="/staff" />
    </>
  );
}
