"use client";

import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { BookingProvider } from "@/lib/booking-context";

// The public site's header, footer and booking widgets are loaded lazily and
// only on public pages. The admin/staff PWAs never download that code, which
// keeps their first load (and every cold start on a phone) noticeably lighter.
const SiteHeader = dynamic(() => import("./SiteHeader"));
const SiteFooter = dynamic(() => import("./SiteFooter"));
const RequestBar = dynamic(() => import("./RequestBar"));
const BudgetFab = dynamic(() => import("./BudgetFab"));

export default function SiteChrome({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  if (path.startsWith("/admin") || path.startsWith("/staff") || path === "/login" || path === "/laundary" || path === "/laundry" || path === "/easy-booking" || path === "/simple") return <>{children}</>;
  return (
    <BookingProvider>
      <SiteHeader />
      {children}
      <SiteFooter />
      <RequestBar />
      <BudgetFab />
    </BookingProvider>
  );
}
