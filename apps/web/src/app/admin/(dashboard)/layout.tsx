"use client";

import { Account } from "@web/app/admin/components/account";
import { AppShell } from "@web/components/app-shell";
import { ADMIN_SIDEBAR_GROUPS } from "@web/config/navigation";
import { type ReactNode, Suspense } from "react";

// A client component because the sidebar groups hold icon components, which a
// server component cannot pass as props.
export default function DashboardLayout({
  children,
}: Readonly<{ children: ReactNode }>) {
  return (
    <Suspense>
      <AppShell
        footer={<Account />}
        groups={ADMIN_SIDEBAR_GROUPS}
        homeUrl="/admin"
      >
        <Suspense>{children}</Suspense>
      </AppShell>
    </Suspense>
  );
}
