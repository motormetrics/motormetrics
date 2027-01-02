import { formatOrdinal } from "@motormetrics/utils/format-ordinal";
import { formatPercentage } from "@motormetrics/utils/format-percentage";
import { percentageChange } from "@web/utils/change-ratio";
import {
  formatMonthLabel,
  formatMonthName,
} from "@web/utils/dates/format-month";
import { shiftMonth } from "@web/utils/dates/month-arithmetic";

export interface MakeMonthFigures {
  /** The make's registrations in `month`, every fuel type. */
  count: number;
  make: string;
  /** Every make's registrations in `month`. */
  marketCount: number;
  /** Every make's registrations from January up to `month`, when known. */
  marketYearToDate?: number;
  month: string;
  /** The make's registrations in the month before. */
  previousCount: number;
  /** Position among all makes for the year to date, when known. */
  rank?: number;
  /** The make's registrations from January up to and including `month`. */
  yearToDate: number;
}

const formatNumber = (value: number): string => value.toLocaleString("en-SG");

/**
 * The make's search snippet, e.g. "BMW registered 612 new
 * cars in September 2026, up 8.0% on August — 14.5% of the market. 7,340 so
 * far in 2026, the 2nd-most of any make." Plain text gives search engines the
 * make's figures as a sentence, not only as chart bars. A make with none in the
 * month keeps the year's figures; `undefined` when it has none this year.
 */
export function summariseMake({
  count,
  make,
  marketCount,
  marketYearToDate,
  month,
  previousCount,
  rank,
  yearToDate,
}: MakeMonthFigures): string | undefined {
  if (count <= 0 && yearToDate <= 0) {
    return undefined;
  }

  let sentence = `${make} registered ${count > 0 ? formatNumber(count) : "no"} new ${count === 1 ? "car" : "cars"} in ${formatMonthLabel(month)}`;

  if (count > 0 && previousCount > 0) {
    const previousMonth = shiftMonth(month, -1);
    // Name the year only when the comparison crosses into the previous one.
    const previousName =
      previousMonth.slice(0, 4) === month.slice(0, 4)
        ? formatMonthName(previousMonth)
        : formatMonthLabel(previousMonth);
    const change = percentageChange(count, previousCount);
    sentence +=
      change === 0
        ? `, level with ${previousName}`
        : `, ${change > 0 ? "up" : "down"} ${formatPercentage(Math.abs(change))} on ${previousName}`;
  }

  if (count > 0 && marketCount > 0) {
    sentence += ` — ${formatPercentage((count / marketCount) * 100)} of the market`;
  }

  // January's year to date is the month itself, so it adds nothing.
  if (month.endsWith("-01")) {
    return `${sentence}.`;
  }

  const standing = [
    marketYearToDate
      ? `${formatPercentage((yearToDate / marketYearToDate) * 100)} of new cars`
      : null,
    rank === undefined
      ? null
      : `the ${rank === 1 ? "most" : `${formatOrdinal(rank)}-most`} of any make`,
  ]
    .filter(Boolean)
    .join(" and ");
  return `${sentence}. ${formatNumber(yearToDate)} so far in ${month.slice(0, 4)}${standing ? `, ${standing}` : ""}.`;
}

/**
 * The line under the opening figure: "5.4% of new cars · 5th-most of any
 * make". The rank is left out when it is not known.
 */
export function describeStanding({
  count,
  marketCount,
  rank,
}: {
  count: number;
  /** Every make's registrations over the same period. */
  marketCount: number;
  rank?: number;
}): string {
  const share = (count / (marketCount || 1)) * 100;

  return [
    `${share < 0.1 ? "Under 0.1%" : formatPercentage(share)} of new cars`,
    rank === undefined
      ? null
      : `${rank === 1 ? "most" : `${formatOrdinal(rank)}-most`} of any make`,
  ]
    .filter(Boolean)
    .join(" · ");
}
