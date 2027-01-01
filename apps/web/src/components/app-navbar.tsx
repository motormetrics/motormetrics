"use client";

import { Breadcrumbs } from "@heroui/react";
import { AppLayout, Navbar, Sidebar } from "@heroui-pro/react";
import { FOOTER_NAV_ITEMS, type SidebarGroup } from "@web/config/navigation";
import { usePathname } from "next/navigation";

/**
 * Where the page sits in the sidebar: its group, then its section. Pages
 * under a section (a make, a guide, a post) show the section, as the sidebar
 * does. A group of one has no label of its own, and a page outside the
 * sidebar (About, Contact) is named from the footer links.
 */
const getCrumbs = (
  groups: readonly SidebarGroup[],
  pathname: string,
  currentUrl?: string,
) => {
  const group = groups.find(({ items }) =>
    items.some(({ url }) => url === currentUrl),
  );
  const item = group?.items.find(({ url }) => url === currentUrl);

  if (!group || !item) {
    const page = FOOTER_NAV_ITEMS.find(({ href }) => href === pathname);
    return page ? [page.label] : [];
  }

  return [...(group.items.length > 1 ? [group.label] : []), item.title];
};

/**
 * The top row, for AppLayout's `navbar` slot: the button that opens the menu on
 * phones or toggles the sidebar on desktop, and where the page sits.
 */
export function AppNavbar({
  currentUrl,
  groups,
}: {
  currentUrl?: string;
  groups: readonly SidebarGroup[];
}) {
  const pathname = usePathname();
  const crumbs = getCrumbs(groups, pathname, currentUrl);

  return (
    <Navbar maxWidth="full">
      <Navbar.Header className="px-4 md:px-10">
        <AppLayout.MenuToggle />
        <Sidebar.Trigger aria-label="Toggle sidebar" />
        <Breadcrumbs className="min-w-0">
          {crumbs.map((label, index) => (
            <Breadcrumbs.Item
              className={
                index === crumbs.length - 1 ? "font-semibold" : "text-muted"
              }
              key={label}
            >
              {label}
            </Breadcrumbs.Item>
          ))}
        </Breadcrumbs>
      </Navbar.Header>
    </Navbar>
  );
}
