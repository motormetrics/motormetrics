import { cn, Skeleton, Typography } from "@heroui/react";
import { formatCurrency } from "@motormetrics/utils/format-currency";
import {
  CATEGORY_DESCRIPTIONS,
  formatMonth,
  summarisePQP,
  toCategory,
} from "@web/app/(main)/(dashboard)/coe/components/coe-exercise-utils";
import {
  renewalsCaption,
  trendCaption,
} from "@web/app/(main)/(dashboard)/coe/pqp/components/pqp-captions";
import {
  PQPChart,
  type PQPSeries,
  type PQPTrendPoint,
} from "@web/app/(main)/(dashboard)/coe/pqp/components/pqp-chart";
import { TrendViewTabs } from "@web/app/(main)/(dashboard)/coe/pqp/components/pqp-filters";
import {
  type PQPRateRow,
  PQPRatesTable,
} from "@web/app/(main)/(dashboard)/coe/pqp/components/pqp-rates-table";
import {
  categoryName,
  loadPqpData,
  loadPqpView,
  type PQPPageProps,
} from "@web/app/(main)/(dashboard)/coe/pqp/components/pqp-view";
import { RenewalCalculator } from "@web/app/(main)/(dashboard)/coe/pqp/components/renewal-calculator";
import { PQP_CATEGORY_KEYS } from "@web/app/(main)/(dashboard)/coe/pqp/search-params";
import { axisTicks } from "@web/app/(main)/(dashboard)/components/overview-series";
import { SectionErrorBoundary } from "@web/components/error-boundary";
import { CostTrendChip } from "@web/components/shared/cost-trend-chip";
import { SectionHead } from "@web/components/shared/overview";
import {
  formatChartMonth,
  formatMonthName,
} from "@web/utils/dates/format-month";
import { Suspense } from "react";

/** The two category columns of the month-by-month list. */
const MONTH_CELL = "w-36 shrink-0 text-right max-md:w-24";

const SECTION = "flex scroll-mt-4 flex-col gap-4";

/**
 * The renew-or-deregister calculator, on the cached rates. It reads today's
 * date as it renders, which is request-time data, hence the boundary.
 */
export async function PQPCalculator() {
  const { trendData } = await loadPqpData();
  return (
    <Suspense fallback={<Skeleton className="h-96 w-full" />}>
      <RenewalCalculator rates={trendData} />
    </Suspense>
  );
}

/**
 * Every category's PQP by month at the selected term, or how many
 * COEs were renewed for that term each month. The switch changes only this
 * figure, so it sits in the figure's head.
 */
export function PQPTrend({ searchParams }: PQPPageProps) {
  return (
    <section className={SECTION} id="pqp-trend">
      <SectionHead
        title={
          <Suspense fallback="PQP by month, 10-year renewal">
            <TrendTitle searchParams={searchParams} />
          </Suspense>
        }
        trailing={
          <Suspense fallback={<Skeleton className="h-10 w-48" />}>
            <TrendViewTabs />
          </Suspense>
        }
      />
      <SectionErrorBoundary title="PQP trend unavailable">
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          <TrendChart searchParams={searchParams} />
        </Suspense>
      </SectionErrorBoundary>
    </section>
  );
}

async function TrendTitle({ searchParams }: PQPPageProps) {
  const { term, trend } = await loadPqpView(searchParams);
  return trend === "renewals"
    ? `COEs renewed by month, ${term}-year`
    : `PQP by month, ${term}-year renewal`;
}

/** The chart in words, for screen readers: each category's line in turn. */
function trendLabel({
  ascending,
  factor,
  renewals,
  term,
  trend,
}: Awaited<ReturnType<typeof loadPqpView>>): string {
  const captions = PQP_CATEGORY_KEYS.map((key) => {
    const name = categoryName(key);
    return trend === "renewals"
      ? renewalsCaption(name, term, renewals)
      : trendCaption(
          name,
          ascending.map((point) => ({
            month: point.month,
            rate: point[name] * factor,
          })),
        );
  });
  return [
    trend === "renewals"
      ? `COEs renewed by month for ${term} years.`
      : `PQP by month, ${term}-year renewal.`,
    ...captions.filter(Boolean),
  ].join(" ");
}

async function TrendChart({ searchParams }: PQPPageProps) {
  const view = await loadPqpView(searchParams);
  const series: PQPSeries[] = PQP_CATEGORY_KEYS.map((key) => ({
    key: categoryName(key),
    label: `Category ${key}`,
  }));

  if (view.trend === "renewals") {
    const data: PQPTrendPoint[] = view.renewals.map((point, index) => ({
      label: formatChartMonth(point.month),
      title: formatMonth(point.month),
      year:
        index === 0 || point.month.endsWith("-01")
          ? point.month.slice(0, 4)
          : "",
      ...point.counts,
    }));
    const ticks = axisTicks(
      view.renewals.flatMap((point) => Object.values(point.counts)),
      { zero: true },
    );

    return (
      <PQPChart
        data={data}
        label={trendLabel(view)}
        series={series}
        ticks={ticks}
        unit="count"
      />
    );
  }

  const { ascending, factor } = view;
  const data: PQPTrendPoint[] = ascending.map((point, index) => ({
    label: formatChartMonth(point.month),
    title: formatMonth(point.month),
    year:
      index === 0 || point.month.endsWith("-01") ? point.month.slice(0, 4) : "",
    ...Object.fromEntries(
      PQP_CATEGORY_KEYS.map((key) => [
        categoryName(key),
        point[categoryName(key)] * factor,
      ]),
    ),
  }));
  const ticks = axisTicks(
    data.flatMap((point) =>
      PQP_CATEGORY_KEYS.map((key) => Number(point[categoryName(key)])),
    ),
    { zero: false },
  );

  return (
    <PQPChart
      data={data}
      label={trendLabel(view)}
      series={series}
      ticks={ticks}
    />
  );
}

/** The published rate for every category, with the same in one sentence. */
export function PQPRates() {
  return (
    <section className={SECTION} id="pqp-rates">
      <SectionHead title="Cost to renew a COE" />
      <SectionErrorBoundary title="PQP rates unavailable">
        <RatesTable />
      </SectionErrorBoundary>
      <RatesSummary />
    </section>
  );
}

/** The 10-year and 5-year cost of each category, quoted from the data. */
async function RatesSummary() {
  const { ascending } = await loadPqpData();
  const summary = summarisePQP(ascending);
  return summary ? (
    <Typography.Paragraph
      className="max-w-prose tabular-nums"
      color="muted"
      size="sm"
    >
      {summary}
    </Typography.Paragraph>
  ) : null;
}

async function RatesTable() {
  const { ascending, latestPremium } = await loadPqpData();
  const previousMonth = ascending.at(-2)?.month;
  const rows: PQPRateRow[] = PQP_CATEGORY_KEYS.map((key) => {
    const name = categoryName(key);
    const premium = latestPremium(key);
    const rate = ascending.at(-1)?.[name] ?? 0;
    const priorRate = ascending.at(-2)?.[name] ?? 0;
    return {
      changeRatio: priorRate > 0 ? (rate - priorRate) / priorRate : null,
      description: CATEGORY_DESCRIPTIONS[toCategory(key)],
      // Above zero, renewing costs more than the latest premium.
      gapRatio: premium > 0 ? (rate - premium) / premium : null,
      key,
      latestPremium: premium,
      tenYear: rate,
    };
  });

  return (
    <PQPRatesTable
      previousMonthLabel={
        previousMonth ? formatMonthName(previousMonth) : "last month"
      }
      rows={rows}
    />
  );
}

/** Every published month, most recent first, at the selected term. */
export function PQPMonths({ searchParams }: PQPPageProps) {
  return (
    <section className={SECTION} id="pqp-months">
      <SectionHead
        title={
          <Suspense fallback="Monthly PQP, 10-year renewal">
            <MonthsTitle searchParams={searchParams} />
          </Suspense>
        }
      />
      <SectionErrorBoundary title="Monthly rates unavailable">
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          <MonthRows searchParams={searchParams} />
        </Suspense>
      </SectionErrorBoundary>
    </section>
  );
}

async function MonthsTitle({ searchParams }: PQPPageProps) {
  const { term } = await loadPqpView(searchParams);
  return `Monthly PQP, ${term}-year renewal`;
}

async function MonthRows({ searchParams }: PQPPageProps) {
  const { factor, latestMonth, tableRows } = await loadPqpView(searchParams);

  return (
    <div className="flex max-w-3xl flex-col">
      <div className="flex items-end gap-4 px-4 pb-2 font-semibold text-muted text-xs max-md:px-2">
        <span className="min-w-0 flex-1">Month</span>
        {PQP_CATEGORY_KEYS.map((key) => (
          <span className={MONTH_CELL} key={key}>
            Cat {key}
          </span>
        ))}
      </div>
      <ol className="flex flex-col">
        {tableRows.map((row, index) => {
          const earlier = tableRows[index + 1];
          return (
            <li
              className={cn(
                "flex items-center gap-4 px-4 py-2 max-md:px-2",
                row.month === latestMonth && "bg-surface-secondary",
              )}
              key={row.key}
            >
              <span className="min-w-0 flex-1 font-semibold text-sm">
                {formatMonth(row.month)}
              </span>
              {PQP_CATEGORY_KEYS.map((key) => {
                const name = categoryName(key);
                const rate = row[name];
                const earlierRate = earlier?.[name] ?? 0;
                return (
                  <span
                    className={cn(MONTH_CELL, "flex flex-col items-end gap-px")}
                    key={key}
                  >
                    <span className="font-semibold text-base tabular-nums">
                      {rate > 0 ? formatCurrency(rate * factor) : "—"}
                    </span>
                    <span className="text-muted text-xs tabular-nums">
                      {earlier && earlierRate > 0 && rate > 0 ? (
                        <CostTrendChip
                          changeRatio={(rate - earlierRate) / earlierRate}
                        />
                      ) : (
                        "—"
                      )}
                    </span>
                  </span>
                );
              })}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
