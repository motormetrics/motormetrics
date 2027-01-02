import { Skeleton } from "@heroui/react";
import { CategoryTable } from "@web/app/(main)/(dashboard)/cars/deregistrations/components/category-table";
import { DeregistrationsChart } from "@web/app/(main)/(dashboard)/cars/deregistrations/components/deregistrations-chart";
import {
  ReportMonth,
  ReportMonthShort,
} from "@web/app/(main)/(dashboard)/cars/deregistrations/components/deregistrations-head";
import { MonthTable } from "@web/app/(main)/(dashboard)/cars/deregistrations/components/month-table";
import {
  CATEGORIES,
  type ReportProps,
  SERIES_MONTHS,
} from "@web/app/(main)/(dashboard)/cars/deregistrations/components/report-data";
import { stackedPoints } from "@web/app/(main)/(dashboard)/cars/deregistrations/components/stacked-points";
import { trendCaption } from "@web/app/(main)/(dashboard)/cars/deregistrations/components/summary";
import { axisTicks } from "@web/app/(main)/(dashboard)/components/overview-series";
import {
  Hairline,
  SectionHead,
  SourceNote,
} from "@web/components/shared/overview";
import { Suspense } from "react";

const LABELS = CATEGORIES.map(({ label }) => label);

async function TrendChart({ report }: ReportProps) {
  const { month, monthlyRows } = await report;

  return (
    <DeregistrationsChart
      data={stackedPoints(monthlyRows, month)}
      label={
        trendCaption(monthlyRows, month, LABELS) ??
        "Vehicles deregistered by month"
      }
      series={CATEGORIES.map(({ color, label }) => ({ color, label }))}
      ticks={axisTicks(
        monthlyRows.map(({ total }) => total),
        { zero: true },
      )}
    />
  );
}

async function Categories({ report }: ReportProps) {
  const { categories, yearAgoMonth } = await report;

  return (
    <CategoryTable rows={categories} yearAgoLabel={yearAgoMonth.slice(0, 4)} />
  );
}

async function Months({ report }: ReportProps) {
  const { month, monthlyRows } = await report;

  return <MonthTable rows={[...monthlyRows].reverse()} selectedMonth={month} />;
}

/**
 * The page's figures under the head, ruled apart by hairlines. Headings and
 * notes are in the static shell; labels that name the month, the chart and the
 * tables wait on the selected month behind their own boundaries.
 */
export function DeregistrationsReport({ report }: ReportProps) {
  return (
    <>
      <section className="flex scroll-mt-4 flex-col gap-4" id="dr-trend">
        <SectionHead title="Vehicles deregistered by month" />
        <Suspense fallback={<Skeleton className="h-80 w-full" />}>
          <TrendChart report={report} />
        </Suspense>
      </section>

      <Hairline />

      <section className="flex scroll-mt-4 flex-col gap-4" id="dr-categories">
        <SectionHead
          caption={
            <Suspense fallback=" ">
              <ReportMonth report={report} />
            </Suspense>
          }
          title="By category"
        />
        <Suspense fallback={<Skeleton className="h-72 w-full" />}>
          <Categories report={report} />
        </Suspense>
      </section>

      <Hairline />

      <section className="flex scroll-mt-4 flex-col gap-4" id="dr-months">
        <SectionHead
          title={
            <>
              Deregistrations by category, {SERIES_MONTHS} months to{" "}
              <Suspense fallback=" ">
                <ReportMonthShort report={report} />
              </Suspense>
            </>
          }
        />
        <Suspense fallback={<Skeleton className="h-96 w-full" />}>
          <Months report={report} />
        </Suspense>
        {/* The table drops its Exempt column below `lg`, so each note shows
            only where it applies. */}
        <SourceNote className="max-lg:hidden">
          Exempt: vehicles outside the quota system.
        </SourceNote>
        <SourceNote className="lg:hidden">
          Narrower screens show fewer category columns; the total always
          includes every category.
        </SourceNote>
      </section>
    </>
  );
}
