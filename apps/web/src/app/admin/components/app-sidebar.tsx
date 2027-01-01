"use client";

import { Button } from "@heroui/react";
import { Sidebar } from "@heroui-pro/react";
import { authClient } from "@web/app/admin/lib/auth-client";
import { LogoMark } from "@web/components/brand-logo";
import {
  Activity,
  BarChart3,
  Car,
  Database,
  DollarSign,
  Edit3,
  FileText,
  LayoutDashboard,
  LogOut,
  type LucideIcon,
  MessageSquare,
  Settings,
  Share2,
  Users,
  Workflow,
  Wrench,
} from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { toast } from "sonner";

function isRouteActive(pathname: string, url: string) {
  return pathname === url || (url !== "/admin" && pathname.startsWith(url));
}

const data = {
  navigation: [
    {
      title: "Dashboard",
      url: "/admin",
      icon: LayoutDashboard,
    },
    {
      title: "Data Management",
      icon: Database,
      items: [
        {
          title: "Car Registrations",
          url: "/admin/data/cars",
          icon: Car,
        },
        {
          title: "COE Results",
          url: "/admin/data/coe",
          icon: DollarSign,
        },
      ],
    },
    {
      title: "Content Management",
      icon: Edit3,
      items: [
        {
          title: "Blog",
          url: "/admin/content/blog",
          icon: FileText,
        },
        {
          title: "Social Media",
          url: "/admin/content/social",
          icon: Share2,
        },
        {
          title: "Announcements",
          url: "/admin/content/announcements",
          icon: MessageSquare,
        },
      ],
    },
    {
      title: "Workflows",
      url: "/admin/workflows",
      icon: Workflow,
    },
    {
      title: "Analytics",
      url: "/admin/analytics",
      icon: BarChart3,
    },
    {
      title: "System Health",
      url: "/admin/health",
      icon: Activity,
    },
    {
      title: "Users",
      url: "/admin/users",
      icon: Users,
    },
    {
      title: "Logs",
      url: "/admin/logs",
      icon: FileText,
    },
    {
      title: "Settings",
      icon: Settings,
      items: [
        {
          title: "General",
          url: "/admin/settings",
          icon: Settings,
        },
        {
          title: "Maintenance",
          url: "/admin/settings/maintenance",
          icon: Wrench,
        },
      ],
    },
  ],
};

type NavigationLink = {
  title: string;
  url: string;
  icon: LucideIcon;
};

/**
 * The sidebar's contents, rendered twice: `Sidebar` on desktop and
 * `Sidebar.Mobile` on phones. `idSuffix` keeps the two trees' row ids apart.
 */
function Navigation({ idSuffix = "" }: { idSuffix?: string }) {
  const pathname = usePathname();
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

  const renderLink = ({ title, url, icon: Icon }: NavigationLink) => (
    <Sidebar.MenuItem
      href={url}
      id={`${url}${idSuffix}`}
      isCurrent={isRouteActive(pathname, url)}
      key={url}
      textValue={title}
    >
      <Sidebar.MenuIcon>
        <Icon className="size-4" />
      </Sidebar.MenuIcon>
      <Sidebar.MenuLabel>{title}</Sidebar.MenuLabel>
    </Sidebar.MenuItem>
  );

  return (
    <>
      <Sidebar.Header>
        <div className="flex items-center gap-2">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent">
            <LogoMark
              size={22}
              inner="currentColor"
              outer="currentColor"
              className="text-accent-foreground"
            />
          </div>
          <div className="grid flex-1 text-left text-sm leading-tight">
            <span className="truncate font-semibold">MotorMetrics Admin</span>
            <span className="truncate text-muted text-xs">
              {session?.user?.email || "Dashboard"}
            </span>
          </div>
        </div>
      </Sidebar.Header>
      <Sidebar.Content>
        {data.navigation.map((item) => (
          <Sidebar.Group key={item.title}>
            {item.items ? (
              <Sidebar.GroupLabel className="flex items-center gap-2">
                <item.icon aria-hidden="true" className="size-4" />
                {item.title}
              </Sidebar.GroupLabel>
            ) : null}
            <Sidebar.Menu aria-label={item.title}>
              {item.items ? item.items.map(renderLink) : renderLink(item)}
            </Sidebar.Menu>
          </Sidebar.Group>
        ))}
      </Sidebar.Content>
      <Sidebar.Footer>
        <Button fullWidth variant="ghost" onPress={handleSignOut}>
          <LogOut className="size-4" />
          Sign Out
        </Button>
      </Sidebar.Footer>
    </>
  );
}

export const AppSidebar = ({ children }: { children: ReactNode }) => {
  const router = useRouter();

  return (
    <Sidebar.Provider collapsible="offcanvas" navigate={router.push}>
      <Sidebar>
        <Navigation />
      </Sidebar>
      <Sidebar.Mobile>
        <Navigation idSuffix="-mobile" />
      </Sidebar.Mobile>
      <Sidebar.Main>
        <div className="flex items-center gap-2 px-4 pt-4">
          <Sidebar.Trigger />
          <span className="font-semibold md:hidden">MotorMetrics Admin</span>
        </div>
        <div className="container mx-auto p-4 sm:p-6">{children}</div>
      </Sidebar.Main>
    </Sidebar.Provider>
  );
};
