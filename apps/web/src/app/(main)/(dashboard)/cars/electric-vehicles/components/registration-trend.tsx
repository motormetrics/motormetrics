import { Skeleton, Typography } from "@heroui/react";
import { NumberValue } from "@heroui-pro/react";
import type { SelectionProps } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/ev-report";
import {
  changeRatio,
  powertrainTotal,
  resolveMonthIndex,
  sliceRange,
} from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/ev-series";
import { trendCaption } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/ev-summary";
import {
  RegistrationTrendChart,
  type RegistrationTrendPoint,
} from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/registration-trend-chart";
import { RANGE_NOTES } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/constants";
import type { Powertrain } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/search-params";
import { axisTicks } from "@web/app/(main)/(dashboard)/components/overview-series";
import { DeltaChip } from "@web/components/shared/delta-chip";
import { SectionHead, SourceNote } from "@web/components/shared/overview";
import { getEvMonthlyTrend } from "@web/queries/cars";
import {
  formatMonthLabel,
  formatMonthName,
} from "@web/utils/dates/format-month";
import { Suspense } from "react";

/**
 * How each fuel type reads in the caption ("Electric car registrations went
 * from…") and beside the month's figure ("electric cars registered in…").
 */
const HEADINGS: Record<Powertrain, { caption: string; subject: string }> = {
  all: {
    caption: "Electric, petrol-electric and diesel-electric car",
    subject: "electric, petrol-electric and diesel-electric cars",
  },
  bev: {
    caption: "Electric car",
    subject: "electric cars",
  },
  hybrid: {
    caption: "Petrol-electric and diesel-electric car",
    subject: "petrol-electric and diesel-electric cars",
  },
  phev: {
    caption: "Plug-in petrol-electric and diesel-electric car",
    subject: "plug-in petrol-electric and diesel-electric cars",
  },
};

/** "+2.0% vs previous month", with a true minus for a fall. */
const formatChange = (ratio: number): string =>
  `${ratio < 0 ? "−" : "+"}${Math.abs(ratio * 100).toFixed(1)}% vs previous month`;

/** The selected powertrain's months in range, ending at the selected month. */
async function loadTrend({ selection }: SelectionProps) {
  const { latestMonth, month, powertrain, range } = await selection;
  const trend = await getEvMonthlyTrend(latestMonth);
  const index = resolveMonthIndex(
    trend.map((point) => point.month),
    month,
  );
  const point = trend[index];
  if (!point) {
    return null;
  }

  const visibleMonths = sliceRange(trend, index, range);
  const points = visibleMonths.map((entry) => ({
    month: entry.month,
    value: powertrainTotal(entry, powertrain),
  }));
  const firstMonth = points.at(0)?.month ?? point.month;

  return {
    heading: HEADINGS[powertrain],
    period:
      range === "All"
        ? `From ${formatMonthLabel(firstMonth)}`
        : RANGE_NOTES[range],
    point,
    points,
    powertrain,
    previous: trend[index - 1],
    range,
  };
}

async function TrendPeriod({ selection }: SelectionProps) {
  const data = await loadTrend({ selection });

  return data
    ? `${data.period} to ${formatMonthLabel(data.point.month)}`
    : null;
}

async function TrendCaption({ selection }: SelectionProps) {
  const data = await loadTrend({ selection });

  return data ? trendCaption(data.points, data.heading.caption) : null;
}

async function TrendBody({ selection }: SelectionProps) {
  const data = await loadTrend({ selection });
  if (!data) {
    return null;
  }

  const { heading, point, points, powertrain, previous, range } = data;
  const chartData: RegistrationTrendPoint[] = points.map((entry, offset) => {
    const before = points[offset - 1];
    return {
      change: before
        ? formatChange(changeRatio(entry.value, before.value))
        : "First in range",
      month: entry.month,
      title: formatMonthLabel(entry.month),
      value: entry.value,
    };
  });
  const value = powertrainTotal(point, powertrain);

  return (
    <>
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="font-semibold text-2xl tabular-nums tracking-tight">
          <NumberValue locale="en-SG" maximumFractionDigits={0} value={value} />
        </span>
        <Typography.Paragraph className="tabular-nums" color="muted" size="sm">
          {previous ? (
            <>
              <DeltaChip
                className="font-semibold text-foreground"
                value={
                  changeRatio(value, powertrainTotal(previous, powertrain)) *
                  100
                }
              />{" "}
              vs {formatMonthName(previous.month)} ·{" "}
            </>
          ) : null}
          {heading.subject} registered in {formatMonthLabel(point.month)}
        </Typography.Paragraph>
      </div>
      {chartData.length > 1 ? (
        <RegistrationTrendChart
          data={chartData}
          range={range}
          ticks={axisTicks(
            chartData.map((entry) => entry.value),
            { zero: true },
          )}
        />
      ) : null}
    </>
  );
}

/**
 * Figure 1: registrations over time for the fuel type and range chosen in the
 * page's filters. The eyebrow, title and source are in the static shell;
 * everything that follows the search params waits behind its own boundary.
 */
export function RegistrationTrend({ selection }: SelectionProps) {
  return (
    <section className="flex scroll-mt-4 flex-col gap-4" id="ev-trend">
      <SectionHead
        caption={
          <Suspense fallback=" ">
            <TrendCaption selection={selection} />
          </Suspense>
        }
        eyebrow={
          <>
            Figure 1 · Registrations ·{" "}
            <Suspense fallback=" ">
              <TrendPeriod selection={selection} />
            </Suspense>
          </>
        }
        title="New registrations by month"
      />
      <Suspense fallback={<Skeleton className="h-96 w-full" />}>
        <TrendBody selection={selection} />
      </Suspense>
      <SourceNote>
        Source: LTA via DataMall · New car registrations each month, for the
        fuel type and trend range set in the filters. Y-axis starts at zero.
        Hover or tap for values.
      </SourceNote>
    </section>
  );
}
