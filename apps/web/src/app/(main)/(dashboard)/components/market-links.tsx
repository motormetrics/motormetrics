import { Typography } from "@heroui/react";
import { ArrowRight } from "lucide-react";
import Link from "next/link";

/**
 * The way on from the homepage's figures: LTA's Category A and B proposal, as
 * a whole-row link ruled by a hairline. The label names LTA without a closing
 * date: whether the consultation is still open depends on today, and the page
 * cannot read the clock under Cache Components. The merger post carries the
 * dates.
 */
export function MarketLinks() {
  return (
    <Link
      className="group flex w-full flex-col gap-1 border-separator border-t py-4 text-foreground no-underline"
      href="/blog/lta-coe-category-merger-proposal"
    >
      <Typography.Paragraph color="muted" size="sm">
        LTA consultation
      </Typography.Paragraph>
      <span className="flex items-center gap-4">
        <Typography.Paragraph weight="semibold">
          Merging Categories A and B
        </Typography.Paragraph>
        <ArrowRight
          aria-hidden
          className="size-4 shrink-0 text-accent transition-transform group-hover:translate-x-0.5"
          strokeWidth={2.25}
        />
      </span>
    </Link>
  );
}
