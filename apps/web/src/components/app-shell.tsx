"use client";

import { AppLayout } from "@heroui-pro/react";
import { AppNavbar } from "@web/components/app-navbar";
import { AppSidebar } from "@web/components/app-sidebar";
import { SIDEBAR_GROUPS, type SidebarGroup } from "@web/config/navigation";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";

// Every page sits under the home url, so home only matches itself.
const matchesPath = (pathname: string, url: string, homeUrl: string) =>
  pathname === url || (url !== homeUrl && pathname.startsWith(`${url}/`));

// The longest matching url wins, so /cars/makes lights up Makes rather than
// New registrations (/cars) as well.
const getCurrentUrl = (
  groups: readonly SidebarGroup[],
  pathname: string,
  homeUrl: string,
) =>
  groups
    .flatMap(({ items }) => items)
    .filter(({ url }) => matchesPath(pathname, url, homeUrl))
    .sort((a, b) => b.url.length - a.url.length)[0]?.url;

/**
 * The page shell, on HeroUI Pro's AppLayout. The router is passed to the layout
 * so menu items navigate client-side. The public site uses the defaults; admin
 * passes its own groups, home and sidebar footer.
 */
export function AppShell({
  children,
  footer,
  groups = SIDEBAR_GROUPS,
  homeUrl = "/",
}: {
  children: ReactNode;
  /** Foot of the sidebar, in place of the public site's. */
  footer?: ReactNode;
  groups?: readonly SidebarGroup[];
  /** Where the logo links to. */
  homeUrl?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const currentUrl = getCurrentUrl(groups, pathname, homeUrl);

  return (
    <AppLayout
      className="bg-background"
      navbar={<AppNavbar currentUrl={currentUrl} groups={groups} />}
      navigate={router.push}
      sidebar={
        <AppSidebar
          currentUrl={currentUrl}
          footer={footer}
          groups={groups}
          homeUrl={homeUrl}
        />
      }
    >
      {/* grid-cols-1 lets the column shrink below its content's width, so a
          long unbroken row cannot widen the page on phones. */}
      <div className="grid grid-cols-1 gap-4 p-4 md:px-10 md:pb-10">
        {children}
      </div>
    </AppLayout>
  );
}
