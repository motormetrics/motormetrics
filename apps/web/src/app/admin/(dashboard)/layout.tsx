import { AppSidebar } from "@web/app/admin/components/app-sidebar";
import { type ReactNode, Suspense } from "react";

export default function DashboardLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <div className="min-h-screen lg:flex">
      <Suspense>
        <AppSidebar />
      </Suspense>
      <div className="min-w-0 flex-1">
        <main className="container mx-auto p-4 sm:p-6">
          <Suspense>{children}</Suspense>
        </main>
      </div>
    </div>
  );
}
