"use client";

import { Card, Chip, Link, Typography } from "@heroui/react";
import { Sidebar, useSidebar } from "@heroui-pro/react";
import {
  LogoMark,
  MARK_ACCENT_ON_DARK,
  Wordmark,
} from "@web/components/brand-logo";
import type { SidebarGroup } from "@web/config/navigation";
import NextLink from "next/link";
import { type ReactNode, useState } from "react";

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
 * Every submenu starts open, so all the links are in view. When a submenu is
 * hidden, closed by the reader or in the icon strip, its parent row takes the
 * current-page mark. In the icon strip, pressing that row opens the sidebar.
 */
function Menu({
  currentUrl,
  groups,
}: {
  currentUrl?: string;
  groups: readonly SidebarGroup[];
}) {
  const { isMobile, isOpen, setOpen } = useSidebar();
  const isCollapsed = !isMobile && !isOpen;
  const [expandedKeys, setExpandedKeys] = useState<Set<string | number>>(
    () => new Set(groups.map(({ label }) => label)),
  );

  return (
    <Sidebar.Group>
      <Sidebar.Menu
        aria-label="Navigation"
        expandedKeys={expandedKeys}
        onExpandedChange={setExpandedKeys}
      >
        {groups.map(({ icon: Icon, items, label }) =>
          items.length === 1 ? (
            <Sidebar.MenuItem
              href={items[0].url}
              id={items[0].url}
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
              id={label}
              isCurrent={
                (isCollapsed || !expandedKeys.has(label)) &&
                items.some(({ url }) => url === currentUrl)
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
                    id={url}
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
 * Transparent, as the sidebar's theme has no surface colour of its own: a
 * default (white) card would carry the theme's light text.
 */
function WhatsNew() {
  const { isMobile, isOpen } = useSidebar();

  // Does not fit the icon strip.
  if (!isMobile && !isOpen) {
    return null;
  }

  return (
    <Card
      className="gap-2 border border-separator bg-default"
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
        {/* The site's link colour is the accent, which sinks into the blue. */}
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
  const { isMobile, isOpen } = useSidebar();

  // Does not fit the icon strip.
  if (!isMobile && !isOpen) {
    return null;
  }

  return (
    <Typography.Paragraph
      className="border-separator border-t px-2 pt-4"
      color="muted"
      size="xs"
    >
      Data from LTA via DataMall.
    </Typography.Paragraph>
  );
}

/**
 * The sidebar, for AppLayout's `sidebar` slot: `Sidebar` on desktop and
 * `Sidebar.Mobile` on phones, with the same contents. Both take the "deep-blue"
 * theme from globals.css, the same in light and dark.
 */
export function AppSidebar({
  currentUrl,
  footer = (
    <>
      <WhatsNew />
      <Source />
    </>
  ),
  groups,
  homeUrl,
}: {
  currentUrl?: string;
  /** Foot of the sidebar. Leave out whatever does not fit the icon strip. */
  footer?: ReactNode;
  groups: readonly SidebarGroup[];
  /** Where the logo links to. */
  homeUrl: string;
}) {
  const body = (
    <>
      <Sidebar.Header>
        <Brand homeUrl={homeUrl} />
      </Sidebar.Header>
      <Sidebar.Content>
        <Menu currentUrl={currentUrl} groups={groups} />
      </Sidebar.Content>
      <Sidebar.Footer>{footer}</Sidebar.Footer>
    </>
  );

  return (
    <>
      <Sidebar className="text-foreground" data-theme="deep-blue">
        {body}
        <Sidebar.Rail />
      </Sidebar>
      <Sidebar.Mobile
        className="bg-background text-foreground"
        data-theme="deep-blue"
      >
        {body}
      </Sidebar.Mobile>
    </>
  );
}
