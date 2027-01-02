import { formatMonthLabel } from "@web/utils/dates/format-month";

/**
 * Pure helpers for the deregistrations page's computed copy: the range bar
 * beside the headline figure and the trend chart's label. They take plain rows
 * so they can be tested without a database.
 */

export interface MonthlyRow {
  /** One count per category, in the page's category order. */
  counts: number[];
  month: string;
  total: number;
}

const formatCount = (value: number) => value.toLocaleString("en-SG");

/** "up 8.9%", "down 2.1%" or "unchanged"; null without a year-ago figure. */
export function yearOnYear(total: number, yearAgoTotal: number) {
  if (yearAgoTotal <= 0) {
    return null;
  }
  const change = ((total - yearAgoTotal) / yearAgoTotal) * 100;
  if (change === 0) {
    return "unchanged";
  }

  return `${change > 0 ? "up" : "down"} ${Math.abs(change).toFixed(1)}%`;
}

/**
 * Where the selected month sits against the low and high of the window. Months
 * before the feed begins total zero; they are gaps, not lows.
 */
export function rangeStats(rows: readonly MonthlyRow[], month: string) {
  const months = rows.filter((row) => row.total > 0);
  const latest = months.find((row) => row.month === month);
  if (!latest || months.length < 2) {
    return null;
  }

  const totals = months.map((row) => row.total);
  const low = Math.min(...totals);
  const high = Math.max(...totals);
  const where =
    latest.total === high
      ? `Highest in ${months.length} months`
      : latest.total === low
        ? `Lowest in ${months.length} months`
        : `${(((high - latest.total) / high) * 100).toFixed(1)}% below the high`;

  return { count: months.length, high, latest: latest.total, low, where };
}

/**
 * "Deregistrations peaked at 7,738 in May 2026 over the 12 months to August
 * 2026, and Category A was the largest category in every month."
 */
export function trendCaption(
  rows: readonly MonthlyRow[],
  month: string,
  labels: readonly string[],
) {
  const months = rows.filter((row) => row.total > 0);
  if (months.length === 0) {
    return null;
  }

  const peak = months.reduce((best, row) =>
    row.total > best.total ? row : best,
  );
  const leaderOf = (row: MonthlyRow) =>
    row.counts.indexOf(Math.max(...row.counts));
  const leader = leaderOf(months[0]);
  const sameLeader = months.every((row) => leaderOf(row) === leader);
  const tail =
    sameLeader && months.length > 1 && labels[leader]
      ? `, and ${labels[leader]} was the largest category in every month`
      : "";

  return `Deregistrations peaked at ${formatCount(peak.total)} in ${formatMonthLabel(peak.month)} over the ${months.length} months to ${formatMonthLabel(month)}${tail}.`;
}
