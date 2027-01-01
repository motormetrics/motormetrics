import { formatDateToMonthYear } from "@motormetrics/utils/format-date-to-month-year";
import { FuelTypeTable } from "@web/app/(main)/(dashboard)/cars/components/fuel-type-table";
import { VehicleTypeTable } from "@web/app/(main)/(dashboard)/cars/components/makes-and-types";
import type { Range } from "@web/app/(main)/(dashboard)/cars/components/ranges";
import { RegistrationsTrendChart } from "@web/app/(main)/(dashboard)/cars/components/registrations-trend-chart";
import {
  formatCount,
  loadRegistrationsReport,
  lookup,
  type ReportProps,
} from "@web/app/(main)/(dashboard)/cars/components/report-head";
import {
  averagePerMonth,
  trendPoints,
} from "@web/app/(main)/(dashboard)/cars/components/trend-points";
import { axisTicks } from "@web/app/(main)/(dashboard)/components/overview-series";
import { percentageChange } from "@web/utils/change-ratio";
import {
  formatChartMonth,
  formatMonthLabel,
} from "@web/utils/dates/format-month";
import { formatVehicleType } from "@web/utils/formatting/format-vehicle-type";

/**
 * The figures under the head: the trend, the fuel type table and the vehicle
 * types. Each piece reads the shared report and streams on its
 * own, so the figure headings stay in the static shell.
 */

/** What each range covers, for the chart's caption. */
const RANGE_CAPTIONS: Record<Range, string> = {
  "1Y": "Last 12 months",
  "3Y": "Last 3 years",
  All: "Every month on record",
};

/** "Last 12 months to August 2026". */
export async function TrendPeriod({ searchParams }: ReportProps) {
  const { latestMonth, range } = await loadRegistrationsReport(searchParams);
  return `${RANGE_CAPTIONS[range]} to ${formatDateToMonthYear(latestMonth)}`;
}

export async function TrendTitle({ searchParams }: ReportProps) {
  const { fuelType } = await loadRegistrationsReport(searchParams);
  return fuelType ? `${fuelType} cars by month` : "New cars by month";
}

/**
 * The chart in words, for screen readers: "New cars by month, last 12 months
 * to November 2026. Registrations peaked at 6,390 in December 2025; …"
 */
function trendLabel({
  fuelType,
  latestMonth,
  month,
  range,
  series,
  value,
}: Awaited<ReturnType<typeof loadRegistrationsReport>>): string {
  const title = `${fuelType ? `${fuelType} cars` : "New cars"} by month, ${RANGE_CAPTIONS[range].toLowerCase()} to ${formatDateToMonthYear(latestMonth)}.`;
  const peak = series.reduce<(typeof series)[number] | undefined>(
    (best, row) => (!best || row.total > best.total ? row : best),
    undefined,
  );
  if (!peak) {
    return title;
  }

  return `${title} Registrations peaked at ${formatCount(peak.total)} in ${formatMonthLabel(peak.month)}; ${formatMonthLabel(month)} had ${formatCount(value)}. The average was ${formatCount(averagePerMonth(series))} a month.`;
}

export async function TrendChart({ searchParams }: ReportProps) {
  const report = await loadRegistrationsReport(searchParams);
  const { fuelType, month, series } = report;

  return (
    <RegistrationsTrendChart
      data={trendPoints(series, month)}
      label={trendLabel(report)}
      seriesName={fuelType ? `${fuelType} cars` : "New cars"}
      ticks={axisTicks(
        series.map(({ total }) => total),
        { zero: true },
      )}
    />
  );
}

function fuelRows(report: Awaited<ReturnType<typeof loadRegistrationsReport>>) {
  const { comparison, registrations, yearToDate } = report;

  return registrations.fuelType.map(({ count, name }) => ({
    change: percentageChange(
      count,
      lookup(comparison.previousMonth.fuelType, name),
    ),
    count,
    name,
    share: (count / (registrations.total || 1)) * 100,
    yearToDate: yearToDate.find((entry) => entry.name === name)?.count ?? 0,
  }));
}

export async function FuelTable({ searchParams }: ReportProps) {
  const report = await loadRegistrationsReport(searchParams);

  return (
    <FuelTypeTable
      previousMonthName={formatChartMonth(
        report.comparison.previousMonth.period,
      )}
      rows={fuelRows(report)}
      // The column runs to the latest month whichever month is selected, so an
      // earlier year is the whole of it.
      yearLabel={
        report.latestMonth.startsWith(`${report.year}-`)
          ? `${report.year} to date`
          : `All of ${report.year}`
      }
    />
  );
}

function vehicleTypeRows(
  report: Awaited<ReturnType<typeof loadRegistrationsReport>>,
) {
  return report.registrations.vehicleType.map(({ count, name }) => ({
    change: percentageChange(
      count,
      lookup(report.comparison.previousYear.vehicleType, name),
    ),
    count,
    name: formatVehicleType(name),
  }));
}

/** "August 2026 · against August 2025". */
export async function VehicleTypePeriod({ searchParams }: ReportProps) {
  const { comparison, month } = await loadRegistrationsReport(searchParams);
  return `${formatMonthLabel(month)} · against ${formatMonthLabel(comparison.previousYear.period)}`;
}

export async function VehicleTypes({ searchParams }: ReportProps) {
  const report = await loadRegistrationsReport(searchParams);

  return (
    <VehicleTypeTable
      previousYear={report.year - 1}
      rows={vehicleTypeRows(report)}
      total={report.registrations.total}
    />
  );
}
