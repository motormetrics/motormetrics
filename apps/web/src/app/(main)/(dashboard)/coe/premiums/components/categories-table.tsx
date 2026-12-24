"use client";

import { cn } from "@heroui/react";
import { formatCurrency } from "@motormetrics/utils/format-currency";
import { useCoeCategory } from "@web/app/(main)/(dashboard)/coe/components/coe-controls";
import type { CategoryKey } from "@web/app/(main)/(dashboard)/coe/components/search-params";
import { CostTrendChip } from "@web/components/shared/cost-trend-chip";

export interface PremiumsCategoryRow {
  /** Change on the previous exercise; null without one. */
  changeRatio: number | null;
  description: string;
  key: CategoryKey;
  premium: number;
}

/** Shared by the header and every row, so the columns line up. */
const ROW = "flex items-center gap-4 px-4";
const CATEGORY_CELL = "flex min-w-0 flex-1 items-baseline gap-2";
const PREMIUM_CELL = "w-32 shrink-0 text-right";
const CHANGE_CELL = "w-28 shrink-0 text-right max-lg:w-24";

/**
 * Every category's result in the selected exercise. Selecting a row selects
 * its category for the headline, the chart and the range, the same as the
 * switch at the top of the page.
 */
export function PremiumsCategoryTable({
  rows,
  selected,
}: {
  rows: PremiumsCategoryRow[];
  selected: CategoryKey;
}) {
  const { isPending, selectCategory } = useCoeCategory();

  return (
    <div className={cn("flex flex-col", isPending && "opacity-70")}>
      <div
        className={cn(
          ROW,
          "items-end pb-2 font-semibold text-muted text-xs max-md:hidden",
        )}
      >
        <span className={CATEGORY_CELL}>Category</span>
        <span className={PREMIUM_CELL}>Premium</span>
        <span className={CHANGE_CELL}>vs previous</span>
      </div>
      <span className="pb-2 font-semibold text-muted text-xs uppercase tracking-wide md:hidden">
        Category · premium
      </span>

      {rows.map((row) => {
        const isActive = row.key === selected;
        return (
          <button
            aria-label={`Select Category ${row.key}`}
            aria-pressed={isActive}
            className={cn(
              ROW,
              "w-full cursor-pointer border-separator border-l-2 py-4 text-left transition-colors hover:bg-surface-secondary max-md:flex-wrap max-md:gap-y-1",
              isActive
                ? "border-l-accent bg-accent-soft"
                : "border-l-transparent",
            )}
            key={row.key}
            onClick={() => selectCategory(row.key)}
            type="button"
          >
            <span
              className={cn(
                CATEGORY_CELL,
                "max-md:flex-col max-md:items-start max-md:gap-1",
              )}
            >
              <span
                className={cn(
                  "whitespace-nowrap text-base",
                  isActive
                    ? "font-bold text-accent"
                    : "font-semibold text-foreground",
                )}
              >
                Category {row.key}
              </span>
              <span className="min-w-0 truncate text-muted text-sm max-md:whitespace-normal">
                {row.description}
              </span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1 md:contents">
              <span
                className={cn(
                  PREMIUM_CELL,
                  "font-semibold text-lg tabular-nums max-md:w-auto",
                )}
              >
                {formatCurrency(row.premium)}
              </span>
              <span
                className={cn(
                  CHANGE_CELL,
                  "text-sm tabular-nums max-md:w-auto",
                )}
              >
                {row.changeRatio === null || row.changeRatio === 0 ? (
                  <span className="text-muted">—</span>
                ) : (
                  <CostTrendChip changeRatio={row.changeRatio} />
                )}
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
