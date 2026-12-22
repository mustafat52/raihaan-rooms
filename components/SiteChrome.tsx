"use client";

import { usePathname } from "next/navigation";

// The public site's header, footer and mobile bar are hidden inside the owner's admin app and the staff app.
export default function SiteChrome({
  header,
  footer,
  bar,
  children,
}: {
  header: React.ReactNode;
  footer: React.ReactNode;
  bar: React.ReactNode;
  children: React.ReactNode;
}) {
  const path = usePathname();
  if (path.startsWith("/admin") || path.startsWith("/staff")) return <>{children}</>;
  return (
    <>
      {header}
      {children}
      {footer}
      {bar}
    </>
  );
}
