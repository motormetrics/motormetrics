import { cn, Skeleton } from "@heroui/react";
import { NumberValue } from "@heroui-pro/react";
import { formatDateToMonthYear } from "@motormetrics/utils/format-date-to-month-year";
import type {
  MakeReportData,
  MakeSectionProps,
} from "@web/app/(main)/(dashboard)/cars/makes/[make]/components/make-report";
import { TableDisclosure } from "@web/app/(main)/(dashboard)/cars/makes/compare/[pair]/components/disclosure";
import { DeltaChip } from "@web/components/shared/delta-chip";
import { percentageChange } from "@web/utils/change-ratio";

/** One row per month, newest first, the selected month shaded. */
function MonthlyRows({
  report: { month, series },
}: {
  report: MakeReportData;
}) {
  return series
    .map((entry, index) => ({
      ...entry,
      previous: index > 0 ? series[index - 1].count : null,
    }))
    .reverse()
    .map(({ count, market, month: seriesMonth, previous, share }) => (
      <div
        className={cn(
          "flex items-center gap-2 py-2 text-sm tabular-nums md:gap-4",
          seriesMonth === month && "bg-surface-secondary",
        )}
        key={seriesMonth}
      >
        <span className="min-w-0 flex-1 truncate font-medium">
          {formatDateToMonthYear(seriesMonth)}
        </span>
        <span className="w-12 text-right font-semibold md:w-16">
          <NumberValue locale="en-SG" maximumFractionDigits={0} value={count} />
        </span>
        <span className="w-12 text-right text-muted md:w-16">
          <NumberValue
            locale="en-SG"
            maximumFractionDigits={0}
            value={market}
          />
        </span>
        <span className="w-12 text-right text-muted md:w-16">
          {share.toFixed(1)}%
        </span>
        {previous === null ? (
          <span className="w-14 text-right text-muted md:w-24">—</span>
        ) : (
          <DeltaChip
            className="w-14 text-right md:w-24"
            value={percentageChange(count, previous)}
          />
        )}
      </div>
    ));
}

/** The make against the whole market month by month, closed by default. */
export function MakeMonthlyTable({ make, report }: MakeSectionProps) {
  return (
    <TableDisclosure title="Monthly share of the whole market">
      <div className="flex flex-col">
        <div className="flex items-center gap-2 pb-2 font-semibold text-muted text-xs md:gap-4">
          <span className="min-w-0 flex-1">Month</span>
          <span className="w-12 truncate text-right md:w-16">{make}</span>
          <span className="w-12 text-right md:w-16">
            <span className="max-md:hidden">All cars</span>
            <span className="md:hidden">All</span>
          </span>
          <span className="w-12 text-right md:w-16">Share</span>
          <span className="w-14 text-right md:w-24">
            <span className="max-md:hidden">vs last month</span>
            <span className="md:hidden">vs prev</span>
          </span>
        </div>
        {report ? (
          <MonthlyRows report={report} />
        ) : (
          <Skeleton className="h-96 w-full" />
        )}
      </div>
    </TableDisclosure>
  );
}
