"use client";

import { Button, Typography } from "@heroui/react";
import { authClient } from "@web/app/admin/lib/auth-client";
import { InsetVariant } from "@web/components/inset-variant";
import type { SidebarGroup } from "@web/config/navigation";
import {
  Activity,
  BarChart3,
  Database,
  Edit3,
  FileText,
  LayoutDashboard,
  LogOut,
  Settings,
  Users,
  Workflow,
} from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { toast } from "sonner";

const ADMIN_GROUPS: readonly SidebarGroup[] = [
  {
    label: "Dashboard",
    icon: LayoutDashboard,
    items: [{ title: "Dashboard", url: "/admin" }],
  },
  {
    label: "Data Management",
    icon: Database,
    items: [
      { title: "Car Registrations", url: "/admin/data/cars" },
      { title: "COE Results", url: "/admin/data/coe" },
    ],
  },
  {
    label: "Content Management",
    icon: Edit3,
    items: [
      { title: "Blog", url: "/admin/content/blog" },
      { title: "Social Media", url: "/admin/content/social" },
      { title: "Announcements", url: "/admin/content/announcements" },
    ],
  },
  {
    label: "Workflows",
    icon: Workflow,
    items: [{ title: "Workflows", url: "/admin/workflows" }],
  },
  {
    label: "Analytics",
    icon: BarChart3,
    items: [{ title: "Analytics", url: "/admin/analytics" }],
  },
  {
    label: "System Health",
    icon: Activity,
    items: [{ title: "System Health", url: "/admin/health" }],
  },
  {
    label: "Users",
    icon: Users,
    items: [{ title: "Users", url: "/admin/users" }],
  },
  {
    label: "Logs",
    icon: FileText,
    items: [{ title: "Logs", url: "/admin/logs" }],
  },
  {
    label: "Settings",
    icon: Settings,
    items: [
      { title: "General", url: "/admin/settings" },
      { title: "Maintenance", url: "/admin/settings/maintenance" },
    ],
  },
];

/** Who is signed in, and the way out. */
function Account() {
  const router = useRouter();
  const { data: session } = authClient.useSession();

  const handleSignOut = async () => {
    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          toast.success("Signed out successfully");
          router.push("/admin/login");
        },
        onError: (ctx) => {
          toast.error(ctx.error.message || "Failed to sign out");
        },
      },
    });
  };

  return (
    <>
      <Typography.Paragraph className="truncate px-2" color="muted" size="xs">
        {session?.user?.email}
      </Typography.Paragraph>
      {/* A ghost button's own colour is near black, lost on the band. */}
      <Button
        className="text-foreground"
        fullWidth
        onPress={handleSignOut}
        variant="ghost"
      >
        <LogOut className="size-4" />
        Sign Out
      </Button>
    </>
  );
}

/** The site's sidebar with the admin sections in it. */
export const AppSidebar = ({ children }: { children: ReactNode }) => (
  <InsetVariant footer={<Account />} groups={ADMIN_GROUPS} homeUrl="/admin">
    {children}
  </InsetVariant>
);
