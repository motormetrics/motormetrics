"use client";

import { formatCurrency } from "@motormetrics/utils/format-currency";
import { useCoeOverview } from "@web/app/(main)/(dashboard)/coe/components/coe-controls";
import {
  changeRatio,
  formatExerciseTick,
  pairedCategories,
  premiumAxisTicks,
  premiumRangeStats,
  toCategory,
  toCategoryKey,
} from "@web/app/(main)/(dashboard)/coe/components/coe-exercise-utils";
import {
  averagePremium,
  type CoeOverviewData,
  categoryHistory,
  exerciseLabel,
  formatPercentChange,
  historyCaption,
} from "@web/app/(main)/(dashboard)/coe/components/overview-figures";
import type {
  CategoryKey,
  ExerciseRange,
} from "@web/app/(main)/(dashboard)/coe/components/search-params";
import { PremiumTrendChart } from "@web/app/(main)/(dashboard)/coe/premiums/components/premium-trend-chart";
import { LegendItem } from "@web/components/shared/legend-item";
import {
  SectionHead,
  SourceNote,
  StatCell,
} from "@web/components/shared/overview";

/**
 * The selected category's premium over the exercises shown, with a ruled
 * strip of its average, high, low and change under the chart. Categories A and
 * B are drawn together whichever is selected. `data` holds every category and
 * the full history, so switching draws from props alone.
 */
export function PremiumsByExerciseView({
  categoryKey,
  data,
  range,
}: {
  categoryKey: CategoryKey;
  data: CoeOverviewData;
  range: ExerciseRange;
}) {
  const shown = pairedCategories(toCategory(categoryKey));
  const [category, paired] = shown;
  const exercises = data.history.slice(-Number(range));
  const strips = shown.flatMap((entry) => {
    const series = categoryHistory(exercises, entry);
    const stats = premiumRangeStats(series);
    return stats ? [{ category: entry, series, stats }] : [];
  });
  const ticks = premiumAxisTicks(
    strips.flatMap(({ series }) => series.map(({ premium }) => premium)),
  );
  const points = exercises.flatMap((exercise, index) => {
    const premium = exercise.results[category]?.premium;
    if (premium === undefined) {
      return [];
    }
    const previous = exercises[index - 1]?.results[category]?.premium;
    const [year, month] = exercise.month.split("-").map(Number);
    return [
      {
        biddingNo: exercise.biddingNo,
        // One change would be ambiguous beside two premiums.
        change:
          previous && !paired ? changeRatio(premium, previous) : undefined,
        label: formatExerciseTick(exercise),
        monthIndex: year * 12 + month - 1,
        pairedPremium: paired ? exercise.results[paired]?.premium : undefined,
        premium,
        title: paired
          ? exerciseLabel(exercise)
          : `${exerciseLabel(exercise)} · ${category}`,
      },
    ];
  });

  return (
    <div className="flex flex-col gap-4">
      <SectionHead
        link={{ href: "/coe/results", label: "All COE results" }}
        title={`${paired ? `${category} and ${toCategoryKey(paired)}` : category}, last ${exercises.length} exercises`}
      />
      {points.length > 0 ? (
        <>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            <LegendItem className="bg-chart-1" label={`${category} premium`} />
            {paired ? (
              <LegendItem className="bg-chart-4" label={`${paired} premium`} />
            ) : null}
          </div>
          <PremiumTrendChart
            data={points}
            label={strips
              .map(({ category: entry, series }) =>
                historyCaption(entry, series),
              )
              .join(" ")}
            name={category}
            pairedName={paired}
            tickMonths={points.length > 12 ? 2 : 1}
            ticks={ticks}
          />
          {ticks[0] > 0 ? (
            <SourceNote>Axis does not start at zero.</SourceNote>
          ) : null}
          <div className="grid grid-cols-2 border-separator border-t md:grid-cols-4">
            {strips.flatMap(({ category: entry, series, stats }) => {
              const name = `Cat ${toCategoryKey(entry)}`;
              return [
                <StatCell
                  key={`${entry}-average`}
                  label={`${name} ${series.length}-exercise average`}
                  note={`change ${formatPercentChange(stats.change)}`}
                  value={formatCurrency(averagePremium(series))}
                />,
                <StatCell
                  key={`${entry}-high`}
                  label={`${name} ${series.length}-exercise high`}
                  note={exerciseLabel(stats.high)}
                  value={formatCurrency(stats.high.premium)}
                />,
                // The low would make eight figures once two categories show.
                ...(paired
                  ? []
                  : [
                      <StatCell
                        key={`${entry}-low`}
                        label={`${name} ${series.length}-exercise low`}
                        note={exerciseLabel(stats.low)}
                        value={formatCurrency(stats.low.premium)}
                      />,
                    ]),
              ];
            })}
          </div>
        </>
      ) : null}
    </div>
  );
}

/** The history for the category in the URL; render inside `<Suspense>`. */
export function PremiumsByExerciseSelected({
  data,
}: {
  data: CoeOverviewData;
}) {
  const { category, range } = useCoeOverview();

  return (
    <PremiumsByExerciseView categoryKey={category} data={data} range={range} />
  );
}
