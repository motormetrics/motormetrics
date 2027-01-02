import { Skeleton } from "@heroui/react";
import { TwoShadeTrendChart } from "@web/app/(main)/(dashboard)/cars/components/two-shade-trend-chart";
import type {
  MakeReportData,
  MakeSectionProps,
} from "@web/app/(main)/(dashboard)/cars/makes/[make]/components/make-report";
import { periodLabel } from "@web/app/(main)/(dashboard)/cars/makes/[make]/components/period";
import { axisTicks } from "@web/app/(main)/(dashboard)/components/overview-series";
import { SectionHead } from "@web/components/shared/overview";
import {
  formatChartMonth,
  formatMonthLabel,
} from "@web/utils/dates/format-month";

/** The chart, the selected month darker. */
function TrendFigure({
  report: { month, series, seriesRange },
  title,
}: {
  report: MakeReportData;
  title: string;
}) {
  const peak = series.reduce((best, row) =>
    row.count > best.count ? row : best,
  );
  const selected = series.find((row) => row.month === month)?.count ?? 0;

  return (
    <TwoShadeTrendChart
      data={series.map(({ count, month: seriesMonth }, index) => {
        const isSelected = seriesMonth === month;
        return {
          count,
          earlier: isSelected ? 0 : count,
          label: formatChartMonth(seriesMonth),
          latest: isSelected ? count : 0,
          title: formatMonthLabel(seriesMonth),
          year:
            index === 0 || seriesMonth.endsWith("-01")
              ? seriesMonth.slice(0, 4)
              : "",
        };
      })}
      height={220}
      label={`${title}, ${periodLabel(month, seriesRange)}. They peaked at ${peak.count.toLocaleString("en-SG")} in ${formatMonthLabel(peak.month)}; ${formatMonthLabel(month)} had ${selected.toLocaleString("en-SG")}.`}
      maxBarSize={40}
      thinTicks
      ticks={axisTicks(
        series.map(({ count }) => count),
        { zero: true },
      )}
      tooltipLabel="Registrations"
    />
  );
}

/** The make's registrations by month. */
export function MakeTrend({ make, report }: MakeSectionProps) {
  const title = `${make}${report?.fuelType ? ` ${report.fuelType}` : ""} registrations by month`;

  return (
    <section className="flex min-w-0 flex-col gap-4" id="make-trend">
      <SectionHead
        caption={
          // A non-breaking space holds the caption's line until it arrives.
          report ? periodLabel(report.month, report.seriesRange) : "\u00a0"
        }
        title={title}
      />
      {report ? (
        <TrendFigure report={report} title={title} />
      ) : (
        <Skeleton className="h-56 w-full" />
      )}
    </section>
  );
}
