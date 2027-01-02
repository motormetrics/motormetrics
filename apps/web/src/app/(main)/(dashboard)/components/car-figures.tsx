import { Table } from "@heroui/react";
import {
  loadMakeRows,
  periodLabel,
} from "@web/app/(main)/(dashboard)/cars/makes/components/make-rows";
import { changeLabel } from "@web/app/(main)/(dashboard)/cars/makes/components/makes-index";
import {
  FuelMixChart,
  type FuelMixPoint,
  type FuelMixSeries,
} from "@web/app/(main)/(dashboard)/components/fuel-mix-chart";
import { fuelCaption } from "@web/app/(main)/(dashboard)/components/market-copy";
import {
  axisTicks,
  windowEndingAt,
} from "@web/app/(main)/(dashboard)/components/overview-series";
import { LegendItem } from "@web/components/shared/legend-item";
import { MakeAvatar } from "@web/components/shared/make-avatar";
import { SectionHead, SourceNote } from "@web/components/shared/overview";
import {
  getMonthlyRegistrationTotals,
  getMonthlyRegistrationTotalsByFuelType,
} from "@web/queries/cars";
import {
  formatChartMonth,
  formatMonthLabel,
} from "@web/utils/dates/format-month";
import { getLatestMonth } from "@web/utils/dates/months";
import Link from "next/link";

const CHART_MONTHS = 12;
/** Matches the head's query, so both read one cache entry. */
const HISTORY_LIMIT = 24;
const TOP_MAKES = 10;

/**
 * The fuel types the monthly chart stacks, bottom first, keyed by LTA's own names.
 * Diesel and the rarer fuels are a handful of cars a month and are left out.
 */
const FUEL_SERIES: (FuelMixSeries & { name: string; swatch: string })[] = [
  {
    color: "var(--chart-1)",
    key: "electric",
    swatch: "bg-chart-1",
    label: "Electric",
    name: "Electric",
  },
  {
    color: "var(--chart-3)",
    key: "hybrid",
    swatch: "bg-chart-3",
    label: "Petrol-Electric",
    name: "Petrol-Electric",
  },
  {
    color: "var(--chart-4)",
    key: "plugIn",
    swatch: "bg-chart-4",
    label: "Petrol-Electric (Plug-In)",
    name: "Petrol-Electric (Plug-In)",
  },
  {
    color: "var(--chart-2)",
    key: "petrol",
    swatch: "bg-chart-2",
    label: "Petrol",
    name: "Petrol",
  },
];

/** The muted period that follows a section title. */
const PERIOD = "font-normal text-muted";

const formatCount = (value: number) => value.toLocaleString("en-SG");

/** New cars by month over the last year, stacked by fuel type. */
export async function FuelMixFigure() {
  const month = await getLatestMonth("cars");
  const [totals, ...byFuel] = await Promise.all([
    getMonthlyRegistrationTotals(HISTORY_LIMIT),
    ...FUEL_SERIES.map(({ name }) =>
      getMonthlyRegistrationTotalsByFuelType(name, HISTORY_LIMIT),
    ),
  ]);

  const months = windowEndingAt(totals, month, CHART_MONTHS);
  if (months.length === 0) {
    return null;
  }
  const counts = byFuel.map(
    (series) => new Map(series.map((row) => [row.month, row.total])),
  );
  const data: FuelMixPoint[] = months.map((row, index) => ({
    label: formatChartMonth(row.month),
    title: formatMonthLabel(row.month),
    total: row.total,
    year: index === 0 || row.month.endsWith("-01") ? row.month.slice(0, 4) : "",
    ...Object.fromEntries(
      FUEL_SERIES.map(({ key }, position) => [
        key,
        counts[position].get(row.month) ?? 0,
      ]),
    ),
  }));

  const shareOf = (point: FuelMixPoint, key: string) =>
    point.total > 0 ? (Number(point[key]) / point.total) * 100 : 0;
  const latest = data[data.length - 1];
  const previous = data.at(-2);
  const ticks = axisTicks(
    data.map((point) =>
      FUEL_SERIES.reduce((sum, { key }) => sum + Number(point[key]), 0),
    ),
    { zero: true },
  );

  return (
    <section
      aria-labelledby="fuel-types-heading"
      className="@container flex scroll-mt-24 flex-col gap-6"
      id="fuel-types"
    >
      <SectionHead
        link={{ href: "/cars", label: "New registrations" }}
        title={
          <span id="fuel-types-heading">
            New cars by month{" "}
            <span className={PERIOD}>
              {formatMonthLabel(months[0].month)} to{" "}
              {formatMonthLabel(months[months.length - 1].month)}, by fuel type
            </span>
          </span>
        }
      />
      <ul className="flex flex-wrap gap-x-4 gap-y-2">
        {FUEL_SERIES.map(({ key, label, swatch }) => (
          <li key={key}>
            <LegendItem className={swatch} label={label} />
          </li>
        ))}
      </ul>
      <FuelMixChart
        data={data}
        label={fuelCaption({
          electric: shareOf(latest, "electric"),
          month: months[months.length - 1].month,
          petrol: shareOf(latest, "petrol"),
          previous: previous
            ? {
                electric: shareOf(previous, "electric"),
                month: months[months.length - 2].month,
              }
            : undefined,
          total: latest.total,
        })}
        series={FUEL_SERIES}
        ticks={ticks}
      />
      <SourceNote>Diesel and other fuels are not shown.</SourceNote>
    </section>
  );
}

/**
 * The ten largest makes this year as ranked rows: registrations, a bar
 * against the leader and the change on last year. Each make opens its page.
 */
export async function TopMakesFigure() {
  const { latestMonth, rows } = await loadMakeRows("ytd", null);
  if (!latestMonth || rows.length === 0) {
    return null;
  }

  const period = periodLabel(latestMonth, "ytd");
  const lastYear = Number(latestMonth.slice(0, 4)) - 1;
  const leaders = rows.slice(0, TOP_MAKES);
  const peak = Math.max(...leaders.map((row) => row.count), 1);

  return (
    <section
      aria-labelledby="top-makes-heading"
      className="flex scroll-mt-24 flex-col gap-6"
      id="top-makes"
    >
      <SectionHead
        link={{ href: "/cars/makes", label: `All ${rows.length} makes` }}
        title={
          <span id="top-makes-heading">
            Leading makes <span className={PERIOD}>{period}</span>
          </span>
        }
      />
      <Table variant="secondary">
        <Table.ScrollContainer>
          <Table.Content
            aria-label={`Leading makes, ${period}`}
            className="tabular-nums"
          >
            <Table.Header>
              <Table.Column isRowHeader>Make</Table.Column>
              <Table.Column className="w-1/2 max-md:hidden">
                <span className="sr-only">Against the leading make</span>
              </Table.Column>
              <Table.Column className="text-right">Cars</Table.Column>
              <Table.Column className="text-right">On {lastYear}</Table.Column>
            </Table.Header>
            <Table.Body>
              {leaders.map((row) => (
                <Table.Row id={row.slug} key={row.slug}>
                  <Table.Cell>
                    <Link
                      className="flex min-w-0 items-center gap-2 font-semibold text-foreground no-underline hover:underline"
                      href={`/cars/makes/${row.slug}`}
                    >
                      <MakeAvatar
                        logoUrl={row.logoUrl}
                        make={row.make}
                        size="sm"
                      />
                      {row.make}
                    </Link>
                  </Table.Cell>
                  <Table.Cell className="w-1/2 max-md:hidden">
                    <span aria-hidden className="block h-2">
                      <span
                        className="block h-full rounded-r-xs bg-chart-1"
                        style={{ width: `${(row.count / peak) * 100}%` }}
                      />
                    </span>
                  </Table.Cell>
                  <Table.Cell className="text-right font-semibold">
                    {formatCount(row.count)}
                  </Table.Cell>
                  <Table.Cell className="text-right">
                    {changeLabel(row, "ytd", latestMonth).replace(
                      ` on ${lastYear}`,
                      "",
                    )}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>
    </section>
  );
}
