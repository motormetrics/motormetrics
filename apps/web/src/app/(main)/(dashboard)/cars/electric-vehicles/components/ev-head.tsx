import { Skeleton } from "@heroui/react";
import {
  loadEvMonth,
  type SelectionProps,
} from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/ev-report";
import {
  evLeadSentence,
  formatPoints,
  shareRange,
} from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/ev-summary";
import { RangeBar } from "@web/components/shared/range-bar";
import { RangeFigure, RangeHero } from "@web/components/shared/range-hero";
import {
  formatMonthLabel,
  formatMonthName,
} from "@web/utils/dates/format-month";
import { Suspense } from "react";

/** Months the range bar under the headline share spans. */
const RANGE_MONTHS = 12;

/** "August 2026", wherever a label names the selected month. */
export async function SelectedMonth({ selection }: SelectionProps) {
  const { month } = await selection;

  return formatMonthLabel(month);
}

/** "August", for labels that carry the year elsewhere. */
async function SelectedMonthName({ selection }: SelectionProps) {
  const { month } = await selection;

  return formatMonthName(month);
}

async function HeroFigures({ selection }: SelectionProps) {
  const { latestMonth, month } = await selection;
  const data = await loadEvMonth({ latestMonth, month });
  if (!data) {
    return null;
  }

  const { index, previousMonth, previousShare, share, shares } = data;
  const range = shareRange(shares, index, RANGE_MONTHS);

  return (
    <>
      <RangeFigure
        change={
          previousMonth && previousShare !== undefined
            ? `${formatPoints(share - previousShare)} vs ${formatMonthName(previousMonth)}`
            : undefined
        }
        value={`${share.toFixed(1)}%`}
      />
      {range ? (
        <RangeBar
          ariaLabel={`Electric share over the ${range.count} months to ${formatMonthLabel(month)}: low ${range.low.toFixed(1)}%, high ${range.high.toFixed(1)}%, now ${range.latest.toFixed(1)}%. ${range.where}.`}
          high={range.high}
          highLabel={`High ${range.high.toFixed(1)}%`}
          low={range.low}
          lowLabel={`${range.count}-month low ${range.low.toFixed(1)}%`}
          value={range.latest}
          where={range.where}
        />
      ) : null}
    </>
  );
}

/**
 * The range hero: the electric share of the month's new
 * cars, its change on the month before, and where it sits in the trailing
 * year. The label is in the static shell; the figures wait on the month.
 */
export function EvHero({ selection }: SelectionProps) {
  return (
    <RangeHero
      label={
        <>
          <span className="font-semibold text-foreground">
            Electric share of new cars
          </span>{" "}
          ·{" "}
          <Suspense fallback=" ">
            <SelectedMonthName selection={selection} />
          </Suspense>
        </>
      }
    >
      <Suspense fallback={<Skeleton className="h-20 w-full" />}>
        <HeroFigures selection={selection} />
      </Suspense>
    </RangeHero>
  );
}

export async function EvLead({ selection }: SelectionProps) {
  const data = await loadEvMonth(await selection);
  if (!data) {
    return null;
  }

  return evLeadSentence({
    batteryElectric: data.point.BEV,
    electrifiedShare: data.electrifiedShare,
    month: data.point.month,
    share: data.share,
    total: data.total,
  });
}
