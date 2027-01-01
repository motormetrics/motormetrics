import { formatDateToMonthYear } from "@motormetrics/utils/format-date-to-month-year";
import type { TrendPoint } from "@web/app/(main)/(dashboard)/cars/components/registrations-trend-chart";
import { formatChartMonth } from "@web/utils/dates/format-month";

/**
 * The monthly series as chart points, with the selected month in the darker
 * series and the axis thinned as the comp does: every month for a year, only
 * Januaries (and the first month) for three years, and only the January year
 * marks beyond that.
 */
export function trendPoints(
  series: { month: string; total: number }[],
  selectedMonth: string,
): TrendPoint[] {
  const count = series.length;

  return series.map(({ month, total }, index) => {
    const isJanuary = month.endsWith("-01");
    const isMarked = index === 0 || isJanuary;
    const isSelected = month === selectedMonth;

    let label = "";
    let year = "";
    if (count <= 12) {
      label = formatChartMonth(month);
      year = isMarked ? month.slice(0, 4) : "";
    } else if (count <= 36) {
      label = isMarked ? formatChartMonth(month) : "";
      year = isMarked ? month.slice(0, 4) : "";
    } else {
      year = isJanuary ? month.slice(0, 4) : "";
    }

    return {
      label,
      other: isSelected ? 0 : total,
      selected: isSelected ? total : 0,
      title: formatDateToMonthYear(month),
      total,
      year,
    };
  });
}

/** Months since year zero, so two can be subtracted. */
const monthIndex = (month: string) => {
  const [year, monthPart] = month.split("-").map(Number);
  return year * 12 + monthPart;
};

/**
 * The mean of the months the chart covers. A fuel type's series leaves out the
 * months it registered nothing, so the total is shared over the calendar
 * months from first to last rather than over the rows.
 */
export function averagePerMonth(
  series: { month: string; total: number }[],
): number {
  const first = series.at(0);
  const last = series.at(-1);
  if (!first || !last) {
    return 0;
  }

  const total = series.reduce((sum, row) => sum + row.total, 0);
  return Math.round(
    total / (monthIndex(last.month) - monthIndex(first.month) + 1),
  );
}
