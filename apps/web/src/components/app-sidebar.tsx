"use client";

import { Breadcrumbs, Card, Chip, Link, Typography } from "@heroui/react";
import { Sidebar, useSidebar } from "@heroui-pro/react";
import {
  LogoMark,
  MARK_ACCENT_ON_DARK,
  Wordmark,
} from "@web/components/brand-logo";
import {
  FOOTER_NAV_ITEMS,
  SIDEBAR_GROUPS,
  type SidebarGroup,
} from "@web/config/navigation";
import NextLink from "next/link";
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

/** The bars and the wordmark in white, as the brand sheet sets them on deep blue. */
function Brand({ homeUrl }: { homeUrl: string }) {
  return (
    <NextLink
      aria-label="MotorMetrics home"
      className="flex shrink-0 items-center gap-2 px-1 py-2 no-underline"
      href={homeUrl}
    >
      <LogoMark inner={MARK_ACCENT_ON_DARK} outer="#FFFFFF" size={26} />
      {/* HeroUI Pro hides this label when the sidebar collapses to icons. */}
      <span data-sidebar="label">
        <Wordmark className="text-lg" colour="#FFFFFF" />
      </span>
    </NextLink>
  );
}

/**
 * The menu, written once and rendered twice: `Sidebar` on desktop and
 * `Sidebar.Mobile` on phones. `idSuffix` keeps the two trees' row ids apart.
 * Every submenu starts open, so all the links are in view. In the icon strip
 * the submenus are hidden, so a parent row stands in for its links: it takes
 * the current-page mark, and pressing it opens the sidebar.
 */
function Menu({
  currentUrl,
  groups,
  idSuffix = "",
}: {
  currentUrl?: string;
  groups: readonly SidebarGroup[];
  idSuffix?: string;
}) {
  const { isMobile, isOpen, setOpen } = useSidebar();
  const isCollapsed = !isMobile && !isOpen;

  return (
    <Sidebar.Group>
      <Sidebar.Menu
        aria-label="Navigation"
        defaultExpandedKeys={groups.map(({ label }) => `${label}${idSuffix}`)}
      >
        {groups.map(({ icon: Icon, items, label }) =>
          items.length === 1 ? (
            <Sidebar.MenuItem
              href={items[0].url}
              id={`${items[0].url}${idSuffix}`}
              isCurrent={items[0].url === currentUrl}
              key={label}
              textValue={items[0].title}
            >
              <Sidebar.MenuIcon>
                <Icon className="size-4" />
              </Sidebar.MenuIcon>
              <Sidebar.MenuLabel>{items[0].title}</Sidebar.MenuLabel>
            </Sidebar.MenuItem>
          ) : (
            <Sidebar.MenuItem
              id={`${label}${idSuffix}`}
              isCurrent={
                isCollapsed && items.some(({ url }) => url === currentUrl)
              }
              key={label}
              onAction={isCollapsed ? () => setOpen(true) : undefined}
              textValue={label}
            >
              <Sidebar.MenuIcon>
                <Icon className="size-4" />
              </Sidebar.MenuIcon>
              <Sidebar.MenuLabel>
                {label}
                <Sidebar.MenuTrigger>
                  <Sidebar.MenuIndicator />
                </Sidebar.MenuTrigger>
              </Sidebar.MenuLabel>
              <Sidebar.Submenu>
                {items.map(({ title, url }) => (
                  <Sidebar.MenuItem
                    href={url}
                    id={`${url}${idSuffix}`}
                    isCurrent={url === currentUrl}
                    key={url}
                    textValue={title}
                  >
                    <Sidebar.MenuLabel>{title}</Sidebar.MenuLabel>
                  </Sidebar.MenuItem>
                ))}
              </Sidebar.Submenu>
            </Sidebar.MenuItem>
          ),
        )}
      </Sidebar.Menu>
    </Sidebar.Group>
  );
}

/**
 * What is new on the site, above the source line. Temporary: remove it once the
 * COE renewals data has been out for a month or so (around 2027-01-01).
 *
 * Transparent on the Deep Blue band: inside the sidebar `--default` and
 * `--separator` are the band's own tint and rule, and the text takes the band's
 * foreground, so a default (white) card would carry light text.
 */
function WhatsNew() {
  return (
    <Card
      className="in-data-[state=collapsed]:hidden gap-2 border border-separator bg-default"
      variant="transparent"
    >
      <Card.Header className="gap-1">
        <Chip color="accent" size="sm" variant="primary">
          New
        </Chip>
        <Typography.Heading className="text-sm" level={4}>
          COE renewals
        </Typography.Heading>
        <Typography.Paragraph color="muted" size="sm">
          See how many owners renew their COE each month.
        </Typography.Paragraph>
      </Card.Header>
      <Card.Footer>
        {/* The site's link colour is the accent, which sinks into the band. */}
        <Link
          className="text-foreground text-xs underline"
          href="/coe/pqp?trend=renewals#pqp-trend"
        >
          View on PQP rates
        </Link>
      </Card.Footer>
    </Card>
  );
}

function Source() {
  return (
    <Typography.Paragraph
      className="in-data-[state=collapsed]:hidden border-separator border-t px-2 pt-4"
      color="muted"
      size="xs"
    >
      Data from LTA via DataMall.
    </Typography.Paragraph>
  );
}

/**
 * HeroUI Pro's default sidebar: a Deep Blue band beside the page, the same in
 * both themes (the band's colours are set in globals.css, as the sidebar has
 * no colour tokens of its own). The router is passed to the
 * provider so menu items navigate client-side. The public site uses the
 * defaults; admin passes its own groups, home and footer.
 */
export function AppSidebar({
  children,
  footer = (
    <>
      <WhatsNew />
      <Source />
    </>
  ),
  groups = SIDEBAR_GROUPS,
  homeUrl = "/",
}: {
  children: ReactNode;
  /** Foot of the sidebar. Hide whatever does not fit the icon strip. */
  footer?: ReactNode;
  groups?: readonly SidebarGroup[];
  /** Where the logo links to. */
  homeUrl?: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const currentUrl = getCurrentUrl(groups, pathname, homeUrl);
  const crumbs = getCrumbs(groups, pathname, currentUrl);

  return (
    <Sidebar.Provider navigate={router.push}>
      {/* globals.css paints the band and its active row on the mobile sidebar
          only, so the desktop one takes both from the band's variables. */}
      <Sidebar className="shell-band bg-(--band) [&_[data-current=true]_.sidebar\_\_menu-item-content]:bg-(--band-accent)">
        <Sidebar.Header>
          <Brand homeUrl={homeUrl} />
        </Sidebar.Header>
        <Sidebar.Content>
          <Menu currentUrl={currentUrl} groups={groups} />
        </Sidebar.Content>
        <Sidebar.Footer>{footer}</Sidebar.Footer>
        <Sidebar.Rail />
      </Sidebar>
      <Sidebar.Mobile>
        <Sidebar.Header>
          <Brand homeUrl={homeUrl} />
        </Sidebar.Header>
        <Sidebar.Content>
          <Menu currentUrl={currentUrl} groups={groups} idSuffix="-mobile" />
        </Sidebar.Content>
        <Sidebar.Footer>{footer}</Sidebar.Footer>
      </Sidebar.Mobile>
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phones: the band becomes a strip with the logo and the menu button. */}
        <div className="shell-band flex items-center justify-between bg-(--band) px-4 py-2 md:hidden">
          <Brand homeUrl={homeUrl} />
          {/* A ghost button's own colour is near black, lost on the band. */}
          <Sidebar.Trigger className="text-foreground" />
        </div>
        <Sidebar.Main className="bg-background">
          <div className="flex items-center gap-2 px-4 pt-4 max-md:hidden md:px-10">
            <Sidebar.Trigger />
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
          </div>
          {/* grid-cols-1 lets the column shrink below its content's width,
              so a long unbroken row cannot widen the page on phones. */}
          <div className="grid grid-cols-1 gap-4 p-4 md:px-10 md:pb-10">
            {children}
          </div>
        </Sidebar.Main>
      </div>
    </Sidebar.Provider>
  );
}
