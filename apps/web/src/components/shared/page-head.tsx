import { cn, Typography } from "@heroui/react";
import { typographyVariants } from "@heroui/styles";
import { FiltersSheet } from "@web/components/shared/page-filters";
import { SharePill } from "@web/components/shared/share-pill";
import type { ComponentProps, ReactNode } from "react";

/**
 * Oversized title, with an optional slot for the controls the comps park on
 * the right (month picker, range tabs). Every v2 page opens with this exact
 * block.
 *
 * The share pill derives its text from the title, so it needs no threading
 * through the call sites.
 *
 * `description` is the lede the report-family comps carry under the title and
 * the bento-family ones do not — passing it is what distinguishes the two
 * openings. The comps set the title two pixels apart between families (50 vs
 * 52); that is below the threshold worth a variant, so both use one scale.
 *
 * `eyebrow` and `sub` are the Hybrid comps' framing: a small uppercase label
 * naming the dataset above the title, and a muted line under it for the date
 * and source. `sub` takes a node so a page can stream it in its own Suspense.
 */
export function PageHead({
  alignToSidebar = false,
  badge,
  contentType,
  controls,
  description,
  eyebrow,
  filters,
  sub,
  title,
}: {
  /**
   * Line the controls up with both edges of the filters sidebar below. For a
   * page whose control is a select; a row of tabs is wider than the sidebar.
   */
  alignToSidebar?: boolean;
  /** Status chip rendered beside the title, e.g. a "Beta" marker. */
  badge?: ReactNode;
  /** What the share pill reports to analytics; dashboards by default. */
  contentType?: ComponentProps<typeof SharePill>["contentType"];
  controls?: ReactNode;
  /** Lede paragraph. Report-family pages set it; bento-family pages omit it. */
  description?: string;
  /** Uppercase label above the title, e.g. "Certificate of Entitlement". */
  eyebrow?: string;
  /**
   * The page's narrowing filters. They live in the right sidebar; passing the
   * same controls here adds the "Filters" button that opens them in a sheet
   * on screens too narrow for the sidebar.
   */
  filters?: ReactNode;
  /** Muted line under the title, usually the period and the source. */
  sub?: ReactNode;
  title: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-wrap items-end gap-6",
        // The grid `PageBody` draws for its sections and sidebar.
        alignToSidebar && "xl:grid xl:grid-cols-4 xl:gap-10",
      )}
    >
      <div
        className={cn(
          "flex flex-col gap-2",
          description && "max-w-prose",
          alignToSidebar && "xl:col-span-3",
        )}
      >
        {eyebrow ? (
          <Typography.Paragraph
            className="uppercase"
            weight="semibold"
            color="muted"
            size="xs"
          >
            {eyebrow}
          </Typography.Paragraph>
        ) : null}
        <div className="flex flex-wrap items-center gap-4">
          <Typography.Heading level={1}>{title}</Typography.Heading>
          {badge}
        </div>
        {/* A div, not a paragraph: a streamed `sub` may fall back to a block
            skeleton. */}
        {sub ? (
          <div
            className={typographyVariants({
              color: "muted",
              type: "body-sm",
            }).base()}
          >
            {sub}
          </div>
        ) : null}
        {description ? (
          <Typography.Paragraph color="muted">
            {description}
          </Typography.Paragraph>
        ) : null}
      </div>
      {/* `min-w-0` so a control wider than the phone — the COE range tabs run
          to 452px — clips into its own scroll area instead of stretching the
          page. */}
      <div
        className={cn(
          "flex min-w-0 max-w-full flex-wrap items-end gap-x-4 gap-y-2 max-md:w-full sm:ml-auto",
          alignToSidebar && "xl:ml-0 xl:flex-nowrap xl:gap-x-2",
        )}
      >
        {controls}
        {filters ? <FiltersSheet>{filters}</FiltersSheet> : null}
        <SharePill contentType={contentType} title={title} />
      </div>
    </div>
  );
}
