import { Typography } from "@heroui/react";
import { FuelTypeSelect } from "@web/app/(main)/(dashboard)/cars/components/filters";
import {
  CountRangeHero,
  changeLabel,
  rangeSummary,
} from "@web/app/(main)/(dashboard)/cars/components/range-hero";
import { RANGE_MONTHS } from "@web/app/(main)/(dashboard)/cars/components/ranges";
import { loadSearchParams } from "@web/app/(main)/(dashboard)/cars/search-params";
import { KeyNumberList } from "@web/components/shared/key-numbers";
import { getDistinctFuelTypes } from "@web/queries/cars";
import {
  getCarsComparison,
  getCarsData,
  getMonthlyRegistrationTotals,
  getMonthlyRegistrationTotalsByFuelType,
  getYearToDateByFuelType,
} from "@web/queries/cars/monthly-registrations";
import {
  getTopMakesByYear,
  getYearlyRegistrations,
} from "@web/queries/cars/yearly-statistics";
import {
  formatChartMonth,
  formatMonthLabel,
  formatMonthName,
} from "@web/utils/dates/format-month";
import { getMonthOrLatest } from "@web/utils/dates/months";
import type { SearchParams } from "nuqs/server";
import { cache } from "react";

/** Months the hero's range spans, ending at the selected month. */
const HERO_MONTHS = 24;

export const formatCount = (value: number) => value.toLocaleString("en-SG");

/** A named count from one of the comparison's breakdowns, or zero. */
export function lookup(
  rows: { count: number; label: string }[],
  name: string,
): number {
  return rows.find((row) => row.label === name)?.count ?? 0;
}

export interface ReportProps {
  searchParams: Promise<SearchParams>;
}

/**
 * Everything the page draws for the selected month, fuel type and range.
 * Every query is cached; `cache` keys on the search params promise so the
 * sections that stream separately share one pass over them per request.
 */
export const loadRegistrationsReport = cache(
  async (searchParams: Promise<SearchParams>) => {
    const {
      fuelType: requestedFuelType,
      month: parsedMonth,
      range,
    } = await loadSearchParams(searchParams);
    // The URL can hold any text, and each distinct fuel type queried is a
    // lasting entry in the shared cache, so only LTA's own values count.
    const fuelType = requestedFuelType
      ? ((await getDistinctFuelTypes()).find(
          (row) => row.fuelType === requestedFuelType,
        )?.fuelType ?? null)
      : null;
    const { latestMonth: newestMonth, month } = await getMonthOrLatest(
      parsedMonth,
      "cars",
    );
    const year = Number(month.slice(0, 4));
    // The whole of an earlier year, or the latest year so far.
    const yearEnd = newestMonth.startsWith(`${year}-`)
      ? newestMonth
      : `${year}-12`;

    const [
      yearlyTotals,
      history,
      registrations,
      comparison,
      yearToDate,
      topMakes,
    ] = await Promise.all([
      getYearlyRegistrations(),
      fuelType
        ? getMonthlyRegistrationTotalsByFuelType(
            fuelType,
            RANGE_MONTHS.All,
            newestMonth,
          )
        : getMonthlyRegistrationTotals(RANGE_MONTHS.All, newestMonth),
      getCarsData(month),
      getCarsComparison(month),
      getYearToDateByFuelType(yearEnd),
      getTopMakesByYear(year, 10),
    ]);

    const series = history.slice(-RANGE_MONTHS[range]);
    const latestMonth = history.at(-1)?.month ?? month;

    // The headline follows the filter: the fuel type's own count when one is
    // selected, the month's full total otherwise.
    const value = fuelType
      ? (registrations.fuelType.find(({ name }) => name === fuelType)?.count ??
        0)
      : registrations.total;
    const previousValue = fuelType
      ? lookup(comparison.previousMonth.fuelType, fuelType)
      : comparison.previousMonth.total;

    const selectedIndex = history.findIndex((row) => row.month === month);
    const heroWindow = history
      .slice(Math.max(0, selectedIndex + 1 - HERO_MONTHS), selectedIndex + 1)
      .map(({ total }) => total);

    const lastTwelve = history.slice(-12).map(({ total }) => total);
    const yearMonths = history.filter((row) =>
      row.month.startsWith(`${year}-`),
    );

    return {
      comparison,
      fuelType,
      history,
      latestMonth,
      month,
      previousValue,
      range,
      registrations,
      series,
      topMakes,
      value,
      year,
      yearMonths,
      yearToDate,
      yearTotal: yearlyTotals.find((entry) => entry.year === year)?.total ?? 0,
      heroRange: rangeSummary(heroWindow, value, `${HERO_MONTHS} months`),
      monthlyAverage: lastTwelve.length
        ? Math.round(
            lastTwelve.reduce((sum, total) => sum + total, 0) /
              lastTwelve.length,
          )
        : 0,
      bestMonth: lastTwelve.length ? Math.max(...lastTwelve) : 0,
    };
  },
);

/** "August 2026". */
export async function ReportMonth({ searchParams }: ReportProps) {
  const { month } = await loadRegistrationsReport(searchParams);
  return formatMonthLabel(month);
}

/** "all fuel types", or the selected fuel type. */
export async function ReportFuel({ searchParams }: ReportProps) {
  const { fuelType } = await loadRegistrationsReport(searchParams);
  return fuelType ?? "all fuel types";
}

/** The fuel type filter, with the values LTA records passed in. */
export async function ReportFuelSelect() {
  const fuelTypes = await getDistinctFuelTypes();
  return (
    <FuelTypeSelect fuelTypes={fuelTypes.map(({ fuelType }) => fuelType)} />
  );
}

export async function ReportHero({ searchParams }: ReportProps) {
  const { comparison, fuelType, heroRange, month, previousValue, value } =
    await loadRegistrationsReport(searchParams);

  if (!heroRange) {
    return null;
  }

  return (
    <CountRangeHero
      change={changeLabel(
        value,
        previousValue,
        formatChartMonth(comparison.previousMonth.period),
      )}
      label={
        fuelType ? `${fuelType} cars registered` : "All new car registrations"
      }
      period={formatMonthLabel(month)}
      range={heroRange}
      span={`${HERO_MONTHS}-month`}
    />
  );
}

/**
 * "4,549 new cars were registered in August 2026, 8.2% fewer than in July;
 * 36,646 so far in 2026."
 */
export async function ReportLead({ searchParams }: ReportProps) {
  const {
    comparison,
    fuelType,
    month,
    previousValue,
    registrations,
    value,
    year,
    yearMonths,
  } = await loadRegistrationsReport(searchParams);
  const noun = fuelType ? `${fuelType} cars` : "new cars";
  const change =
    previousValue > 0
      ? `, ${Math.abs(((value - previousValue) / previousValue) * 100).toFixed(1)}% ${value < previousValue ? "fewer" : "more"} than in ${formatMonthName(comparison.previousMonth.period)}`
      : "";
  const close = fuelType
    ? `, ${((value / (registrations.total || 1)) * 100).toFixed(1)}% of the month's ${formatCount(registrations.total)}`
    : `; ${formatCount(yearMonths.reduce((sum, row) => sum + row.total, 0))} so far in ${year}`;

  return (
    <Typography.Paragraph className="max-w-prose tabular-nums">
      {formatCount(value)} {noun} were registered in {formatMonthLabel(month)}
      {change}
      {close}.
    </Typography.Paragraph>
  );
}

/**
 * The rail's figures: the selected month against the one before, the year so
 * far, and the average and best of the latest twelve months.
 */
export async function ReportKeyNumbers({ searchParams }: ReportProps) {
  const {
    bestMonth,
    comparison,
    history,
    month,
    monthlyAverage,
    previousValue,
    value,
    year,
    yearMonths,
  } = await loadRegistrationsReport(searchParams);
  const best = history.slice(-12).find((row) => row.total === bestMonth);
  const firstMonth = yearMonths.at(0);
  const lastMonth = yearMonths.at(-1);

  return (
    <KeyNumberList
      items={[
        {
          label: formatMonthLabel(month),
          note: `${previousValue > 0 ? `${value < previousValue ? "−" : "+"}${Math.abs(((value - previousValue) / previousValue) * 100).toFixed(1)}% on` : "Against"} ${formatMonthName(comparison.previousMonth.period)}'s ${formatCount(previousValue)}`,
          value: formatCount(value),
        },
        {
          label: `${year} to date`,
          note:
            firstMonth && lastMonth
              ? `${formatMonthName(firstMonth.month)} to ${formatMonthName(lastMonth.month)}`
              : undefined,
          value: formatCount(
            yearMonths.reduce((sum, row) => sum + row.total, 0),
          ),
        },
        {
          label: "12-month average",
          note: "a month",
          value: formatCount(monthlyAverage),
        },
        {
          label: "Best month",
          note: best ? formatMonthLabel(best.month) : "Last 12 months",
          value: formatCount(bestMonth),
        },
      ]}
    />
  );
}
