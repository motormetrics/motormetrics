import { AdminSidebar } from "@web/app/admin/components/admin-sidebar";
import { type ReactNode, Suspense } from "react";

export default function DashboardLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <Suspense>
      <AdminSidebar>
        <Suspense>{children}</Suspense>
      </AdminSidebar>
    </Suspense>
  );
}
