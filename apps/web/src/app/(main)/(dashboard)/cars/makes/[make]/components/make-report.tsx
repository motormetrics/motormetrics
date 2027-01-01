import { Skeleton, Typography } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import { EmptyState } from "@heroui-pro/react";
import { formatDateToMonthYear } from "@motormetrics/utils/format-date-to-month-year";
import { GoBackButton } from "@web/app/(main)/(dashboard)/cars/makes/[make]/components/go-back-button";
import {
  MakeFuelMix,
  MakeVehicleMix,
} from "@web/app/(main)/(dashboard)/cars/makes/[make]/components/make-fuel-mix";
import { MakeMonthlyTable } from "@web/app/(main)/(dashboard)/cars/makes/[make]/components/make-monthly-table";
import { MakePeers } from "@web/app/(main)/(dashboard)/cars/makes/[make]/components/make-peers";
import { MakeTrend } from "@web/app/(main)/(dashboard)/cars/makes/[make]/components/make-trend";
import { periodWindow } from "@web/app/(main)/(dashboard)/cars/makes/[make]/components/period";
import { describeStanding } from "@web/app/(main)/(dashboard)/cars/makes/[make]/components/summary";
import {
  loadSearchParams,
  type Range,
} from "@web/app/(main)/(dashboard)/cars/makes/[make]/search-params";
import { Hairline, Headline } from "@web/components/shared/overview";
import {
  getMakeCrossTab,
  getMakeTotalsInRange,
  getMarketMonthlyTotals,
} from "@web/queries/cars/makes/period-totals";
import { getCarLogoMap } from "@web/queries/logos";
import { shiftMonth } from "@web/utils/dates/month-arithmetic";
import { getLatestMonth, getMonthOrLatest } from "@web/utils/dates/months";
import { formatVehicleType } from "@web/utils/formatting/format-vehicle-type";
import { FileQuestion, Home } from "lucide-react";
import Link from "next/link";
import type { SearchParams } from "nuqs/server";
import { cache, Suspense } from "react";

/** How many makes the peer list shows, the current one always among them. */
const PEER_COUNT = 8;

function monthsBetween(start: string, end: string): string[] {
  const months: string[] = [];
  for (let month = start; month <= end; month = shiftMonth(month, 1)) {
    months.push(month);
  }

  return months;
}

function sumBy<T>(rows: T[], value: (row: T) => number): number {
  return rows.reduce((total, row) => total + value(row), 0);
}

/** Total by key, highest first — the shape every breakdown on this page wants. */
function tally<T>(
  rows: T[],
  key: (row: T) => string,
  value: (row: T) => number,
): { count: number; name: string }[] {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const name = key(row);
    totals.set(name, (totals.get(name) ?? 0) + value(row));
  }

  return [...totals]
    .map(([name, count]) => ({ count, name }))
    .sort((a, b) => b.count - a.count);
}

/**
 * Every figure the report draws for the selected period, month and fuel type.
 * The queries are cached. Wrapped in React's `cache` so the filters, which sit
 * outside the report, share the one computation per request.
 */
export const loadMakeReport = cache(async function loadMakeReport(
  make: string,
  searchParams: Promise<SearchParams>,
) {
  const {
    fuelType,
    month: parsedMonth,
    range,
  } = await loadSearchParams(searchParams);
  const { latestMonth, month } = await getMonthOrLatest(parsedMonth, "cars");

  const { end, start } = periodWindow(month, range);

  // A single-month period still draws its trailing year: one column and one
  // table row say nothing about direction, which is what both are there for.
  const seriesStart = start === end ? shiftMonth(end, -11) : start;
  const seriesMonths = monthsBetween(seriesStart, end);

  // The cross-tab runs to the latest month whichever month is selected, so a
  // make has one entry rather than one per month.
  const [crossTab, makeTotals, marketMonthly, logoUrlBySlug] =
    await Promise.all([
      getMakeCrossTab(make, latestMonth),
      getMakeTotalsInRange(start, end, latestMonth),
      getMarketMonthlyTotals(seriesStart, end, latestMonth),
      getCarLogoMap(),
    ]);

  const matchesFuel = (row: { fuelType: string }) =>
    !fuelType || row.fuelType === fuelType;
  const inWindow = (row: { month: string }) =>
    row.month >= start && row.month <= end;

  /** The window, every fuel type — what the fuel and vehicle mixes divide by. */
  const windowRows = crossTab.filter(inWindow);
  const total = sumBy(windowRows.filter(matchesFuel), (row) => row.count);
  const makeTotal = sumBy(windowRows, (row) => row.count);

  const fuelTotals = tally(
    windowRows,
    (row) => row.fuelType,
    (row) => row.count,
  );
  const vehicleTotals = tally(
    windowRows,
    (row) => row.vehicleType,
    (row) => row.count,
  );

  // Only the fuel types this make actually registers in the period are offered,
  // plus whichever one is selected, so a filter can always be undone.
  const fuelTypeOptions = fuelTotals.map(({ name }) => name);
  if (fuelType && !fuelTypeOptions.includes(fuelType)) {
    fuelTypeOptions.push(fuelType);
  }

  const makeByMonth = new Map<string, number>();
  for (const row of crossTab) {
    if (matchesFuel(row)) {
      makeByMonth.set(row.month, (makeByMonth.get(row.month) ?? 0) + row.count);
    }
  }
  const marketByMonth = new Map(
    marketMonthly.map(({ month: seriesMonth, total: marketTotal }) => [
      seriesMonth,
      marketTotal,
    ]),
  );
  const series = seriesMonths.map((seriesMonth) => {
    const count = makeByMonth.get(seriesMonth) ?? 0;
    const market = marketByMonth.get(seriesMonth) ?? 0;
    return {
      count,
      market,
      month: seriesMonth,
      share: (count / (market || 1)) * 100,
    };
  });

  const marketTotal = sumBy(
    monthsBetween(start, end),
    (windowMonth) => marketByMonth.get(windowMonth) ?? 0,
  );

  const rank = makeTotals.findIndex((entry) => entry.make === make) + 1;
  const peers = makeTotals.slice(0, PEER_COUNT);
  if (rank > PEER_COUNT) {
    peers.splice(PEER_COUNT - 1, 1, makeTotals[rank - 1]);
  }

  const periodCaption =
    range === "month"
      ? formatDateToMonthYear(month)
      : `${formatDateToMonthYear(start)} – ${formatDateToMonthYear(end)}`;

  // Every fuel type the make registered in the period, whatever the switch
  // is set to, each with the two vehicle types that carry its volume.
  const fuelMix = fuelTotals.map(({ count, name }) => {
    const leading = tally(
      windowRows.filter((row) => row.fuelType === name),
      (row) => row.vehicleType,
      (row) => row.count,
    )
      .slice(0, 2)
      .map(({ name: vehicleType }) => formatVehicleType(vehicleType));

    return {
      count,
      name,
      note:
        leading.length > 1
          ? `${leading.join(" and ")} carry the volume`
          : `All of it ${leading[0]}`,
    };
  });

  // Every vehicle type the make registered in the period, as the fuel types
  // above: whatever the fuel type filter is set to.
  const vehicleMix = vehicleTotals.map(({ count, name }) => ({
    count,
    name: formatVehicleType(name),
  }));

  // The chart runs over the year to date, or the trailing year when the
  // period is a single month.
  const seriesRange: Range = range === "ytd" && start !== end ? "ytd" : "12m";

  return {
    fuelMix,
    fuelType,
    fuelTypeOptions,
    logoUrlBySlug,
    makeTotal,
    marketTotal,
    month,
    peers,
    periodCaption,
    range,
    rank,
    series,
    seriesRange,
    total,
    vehicleMix,
  };
});

export type MakeReportData = Awaited<ReturnType<typeof loadMakeReport>>;

/** What every section of the report takes. */
export interface MakeSectionProps {
  make: string;
  /** Left out while it loads: a section then shows its heading over a skeleton. */
  report?: MakeReportData;
}

/**
 * The make's registrations for the period, with its share of new cars and its
 * rank. The rank covers every fuel type, so a fuel type filter drops it.
 */
function MakeHeadline({ report }: Pick<MakeSectionProps, "report">) {
  if (!report) {
    return <Skeleton className="h-28 w-80 max-w-full" />;
  }

  const { fuelType, marketTotal, rank, total } = report;
  if (total === 0) {
    return (
      <Typography.Paragraph color="muted">
        {fuelType
          ? "No registrations for this fuel type in the period."
          : "No registrations in the period."}
      </Typography.Paragraph>
    );
  }

  return (
    <Headline
      caption={describeStanding({
        count: total,
        marketCount: marketTotal,
        rank: !fuelType && rank > 0 ? rank : undefined,
      })}
      label={fuelType ? `New ${fuelType} cars` : "New cars"}
      size="md"
      value={total.toLocaleString("en-SG")}
    />
  );
}

/**
 * The report's sections in order. One with nothing to draw is left out: a
 * make can have none in the period yet some in the year the chart runs over.
 */
function ReportSections({ make, report }: MakeSectionProps) {
  const hasSeries = !report || report.series.some(({ count }) => count > 0);
  const hasMix = !report || report.makeTotal > 0;

  return (
    <>
      <MakeHeadline report={report} />

      {hasSeries ? (
        <>
          <Hairline />
          <div className="flex min-w-0 flex-col gap-4">
            <MakeTrend make={make} report={report} />
            <MakeMonthlyTable make={make} report={report} />
          </div>
        </>
      ) : null}

      {hasMix ? (
        <>
          <Hairline />
          <MakeFuelMix report={report} />
          <Hairline />
          <MakeVehicleMix report={report} />
        </>
      ) : null}

      <Hairline />
      <MakePeers make={make} report={report} />
    </>
  );
}

async function LoadedReport({
  make,
  searchParams,
}: {
  make: string;
  searchParams: Promise<SearchParams>;
}) {
  const report = await loadMakeReport(make, searchParams);

  return <ReportSections make={make} report={report} />;
}

/**
 * The make's report. It awaits only what depends on the make, so for a
 * pre-built make every heading is in the static shell, as the fallback; the
 * figures follow the search params.
 */
export async function MakeReport({
  make,
  searchParams,
}: {
  make: string;
  searchParams: Promise<SearchParams>;
}) {
  const crossTab = await getMakeCrossTab(make, await getLatestMonth("cars"));

  if (crossTab.length === 0) {
    return (
      <EmptyState size="lg">
        <EmptyState.Header>
          <EmptyState.Media variant="icon">
            <FileQuestion />
          </EmptyState.Media>
          <EmptyState.Title>No Data Available</EmptyState.Title>
          <EmptyState.Description className="max-w-sm">
            The requested data could not be found. Please try a different
            selection.
          </EmptyState.Description>
        </EmptyState.Header>
        <EmptyState.Content className="flex-row gap-4">
          <Link className={buttonVariants({ variant: "outline" })} href="/">
            <Home className="size-4" />
            Go Home
          </Link>
          <GoBackButton />
        </EmptyState.Content>
      </EmptyState>
    );
  }

  return (
    <Suspense fallback={<ReportSections make={make} />}>
      <LoadedReport make={make} searchParams={searchParams} />
    </Suspense>
  );
}
