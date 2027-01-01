import { Skeleton, Typography } from "@heroui/react";
import { NumberValue } from "@heroui-pro/react";
import type { ReportProps } from "@web/app/(main)/(dashboard)/cars/deregistrations/components/report-data";
import {
  leadSentence,
  rangeStats,
} from "@web/app/(main)/(dashboard)/cars/deregistrations/components/summary";
import { RangeBar } from "@web/components/shared/range-bar";
import { RangeFigure, RangeHero } from "@web/components/shared/range-hero";
import {
  formatMonthLabel,
  formatMonthShortLabel,
} from "@web/utils/dates/format-month";
import { Suspense } from "react";

const formatCount = (value: number) => value.toLocaleString("en-SG");

/** "August 2026", wherever a label names the selected month. */
export async function ReportMonth({ report }: ReportProps) {
  const { month } = await report;

  return formatMonthLabel(month);
}

/** "Dec 2025", for the denser labels. */
export async function ReportMonthShort({ report }: ReportProps) {
  const { month } = await report;

  return formatMonthShortLabel(month);
}

async function HeroFigures({ report }: ReportProps) {
  const {
    categories,
    change,
    month,
    monthlyRows,
    priorMonth,
    priorTotal,
    total,
  } = await report;
  if (total === 0) {
    return null;
  }

  const difference = total - priorTotal;
  const sign = difference < 0 ? "−" : "+";
  const range = rangeStats(monthlyRows, month);

  return (
    <>
      <RangeFigure
        change={
          priorTotal > 0
            ? `${sign}${Math.abs((difference / priorTotal) * 100).toFixed(1)}% · ${sign}${formatCount(Math.abs(difference))}`
            : undefined
        }
        value={
          <NumberValue locale="en-SG" maximumFractionDigits={0} value={total} />
        }
      />
      {range ? (
        <RangeBar
          ariaLabel={`Against the ${range.count} months to ${formatMonthLabel(month)}: low ${formatCount(range.low)}, high ${formatCount(range.high)}, now ${formatCount(range.latest)}. ${range.where}.`}
          high={range.high}
          highLabel={`High ${formatCount(range.high)}`}
          low={range.low}
          lowLabel={`${range.count}-month low ${formatCount(range.low)}`}
          value={range.latest}
          where={range.where}
        />
      ) : null}
      <Typography.Paragraph className="tabular-nums" color="muted" size="sm">
        {priorTotal > 0
          ? `vs ${formatMonthLabel(priorMonth)} at ${formatCount(priorTotal)} · `
          : ""}
        {categories.length} categories
        {change ? ` · ${change} on a year earlier` : ""}
      </Typography.Paragraph>
    </>
  );
}

/**
 * Direction D's range hero: the month's total, its change on the month
 * before, and where it sits in the trailing year. The label is in the static
 * shell; the figures wait on the selected month.
 */
export function DeregistrationsHero({ report }: ReportProps) {
  return (
    <RangeHero
      label={
        <>
          <span className="font-semibold text-foreground">
            Vehicles deregistered
          </span>{" "}
          · {/* A non-breaking space holds the line until the month arrives. */}
          <Suspense fallback=" ">
            <ReportMonth report={report} />
          </Suspense>
        </>
      }
    >
      <Suspense fallback={<Skeleton className="h-24 w-full" />}>
        <HeroFigures report={report} />
      </Suspense>
    </RangeHero>
  );
}

/** The lead under the hero, from the month's largest category. */
export async function DeregistrationsLead({ report }: ReportProps) {
  const { categories, change, month, total } = await report;

  return (
    leadSentence(categories, total, month, change) ??
    `No deregistration data available for ${formatMonthLabel(month)}.`
  );
}
