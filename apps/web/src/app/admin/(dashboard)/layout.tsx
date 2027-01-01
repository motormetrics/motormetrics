import { AppSidebar } from "@web/app/admin/components/app-sidebar";
import { type ReactNode, Suspense } from "react";

export default function DashboardLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <Suspense>
      <AppSidebar>
        <Suspense>{children}</Suspense>
      </AppSidebar>
    </Suspense>
  );
}
