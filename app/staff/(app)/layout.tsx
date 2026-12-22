import { requireStaff } from "@/lib/auth";
import StaffShell from "@/components/staff/StaffShell";

export const dynamic = "force-dynamic";

export default async function StaffAppLayout({ children }: { children: React.ReactNode }) {
  await requireStaff();
  return <StaffShell>{children}</StaffShell>;
}
