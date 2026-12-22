import { requireAdmin } from "@/lib/auth";
import { isPersistent } from "@/lib/db";
import AdminShell from "@/components/admin/AdminShell";

export const dynamic = "force-dynamic";

export default async function AdminAppLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  const demo = !isPersistent && process.env.NODE_ENV === "production";
  return (
    <AdminShell>
      {demo && (
        <p role="alert" className="mb-4 rounded-2xl bg-rust-soft px-4 py-3 text-sm text-rust">
          Your database is not connected yet, so changes will be lost when the site updates. Add the Supabase
          settings in your hosting dashboard.
        </p>
      )}
      {children}
    </AdminShell>
  );
}
