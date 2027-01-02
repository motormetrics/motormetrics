"use client";

import { cn, ProgressBar } from "@heroui/react";
import { DeltaChip } from "@web/components/shared/delta-chip";
import { parseAsString, useQueryState } from "nuqs";
import posthog from "posthog-js";
import { useTransition } from "react";

export interface FuelTypeRow {
  /** Signed percentage change on the previous month. */
  change: number;
  count: number;
  name: string;
  /** Percentage of the month's registrations. */
  share: number;
  yearToDate: number;
}

// The table folds by its own width, not the screen's: beside the site's menu,
// a tablet leaves it little more room than a phone.
const ROW = "flex items-center gap-4 px-2 @max-2xl:gap-2 @max-2xl:px-1";
const NAME_CELL = "min-w-0 flex-1 truncate";
const CARS_CELL = "w-24 shrink-0 text-right @max-2xl:w-16";
const SHARE_CELL =
  "flex w-40 shrink-0 items-center justify-end gap-2 @max-2xl:w-14 @3xl:w-56";
const YEAR_CELL = "w-24 shrink-0 text-right @max-2xl:hidden";
const CHANGE_CELL = "w-24 shrink-0 text-right @max-2xl:w-16";

const formatCount = (value: number): string => value.toLocaleString("en-SG");

/**
 * The month's registrations by fuel type as a ruled table. Each row is a
 * toggle for the page's fuel filter, as the comp has it: selecting a row
 * narrows the headline and chart to that fuel type, and selecting it again
 * clears the filter.
 *
 * Writes the same `fuelType` param as the tabs, with `shallow: false` so the
 * server re-renders the page against it.
 */
export function FuelTypeTable({
  previousMonthName,
  rows,
  yearLabel,
}: {
  /** "Feb", for the change column's header. */
  previousMonthName: string;
  rows: FuelTypeRow[];
  /** "2026 to date", or "All of 2025" for an earlier year. */
  yearLabel: string;
}) {
  const [isPending, startTransition] = useTransition();
  const [selected, setSelected] = useQueryState(
    "fuelType",
    parseAsString.withOptions({ shallow: false, startTransition }),
  );

  // Bars are scaled to the largest fuel type, so the leader fills its track.
  const leadCount = Math.max(1, ...rows.map((row) => row.count));

  return (
    <div className="@container">
      {/* Pulled out by the rows' padding, so the text lines up with the section's
          heading and the tint of a hovered row reaches past it. */}
      <div
        className={cn(
          "-mx-2 @max-2xl:-mx-1 flex flex-col",
          isPending && "opacity-70",
        )}
      >
        <div className={cn(ROW, "pb-2 font-semibold text-muted text-xs")}>
          <span className={NAME_CELL}>Fuel type</span>
          <span className={CARS_CELL}>Cars</span>
          <span className={cn(SHARE_CELL, "block text-right")}>Share</span>
          <span className={YEAR_CELL}>{yearLabel}</span>
          <span className={CHANGE_CELL}>vs {previousMonthName}</span>
        </div>
        {rows.map((row) => {
          const isActive = row.name === selected;
          return (
            // A div row rather than a button: the share bar is a block-level
            // progress bar, which a button cannot contain. The name is the
            // button, stretched over the row so the whole row stays clickable.
            <div
              className={cn(
                ROW,
                "relative py-2 transition-colors hover:bg-surface-secondary",
                isActive && "bg-accent-soft",
              )}
              key={row.name}
            >
              <button
                aria-pressed={isActive}
                className={cn(
                  NAME_CELL,
                  "cursor-pointer text-left text-sm outline-none after:absolute after:inset-0 focus-visible:after:ring-2 focus-visible:after:ring-focus",
                  isActive
                    ? "font-bold text-accent"
                    : "font-medium text-foreground",
                )}
                onClick={() => {
                  const next = isActive ? null : row.name;
                  posthog.capture("dashboard_filter_changed", {
                    filter: "fuel_type",
                    value: next,
                  });
                  setSelected(next);
                }}
                type="button"
              >
                {row.name}
              </button>
              <span
                className={cn(CARS_CELL, "font-semibold text-sm tabular-nums")}
              >
                {formatCount(row.count)}
              </span>
              <span className={SHARE_CELL}>
                <ProgressBar
                  aria-label={`${row.name} against the largest fuel type`}
                  className="@max-2xl:hidden min-w-0 flex-1"
                  value={(row.count / leadCount) * 100}
                >
                  <ProgressBar.Track>
                    <ProgressBar.Fill />
                  </ProgressBar.Track>
                </ProgressBar>
                <span className="w-12 shrink-0 text-right text-foreground text-sm tabular-nums">
                  {row.share.toFixed(1)}%
                </span>
              </span>
              <span
                className={cn(
                  YEAR_CELL,
                  "text-foreground text-sm tabular-nums",
                )}
              >
                {formatCount(row.yearToDate)}
              </span>
              <DeltaChip
                className={cn(CHANGE_CELL, "text-sm")}
                value={row.change}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
