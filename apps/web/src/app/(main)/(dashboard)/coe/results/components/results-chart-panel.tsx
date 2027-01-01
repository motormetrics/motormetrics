import {
  COE_CATEGORIES,
  formatMonth,
} from "@web/app/(main)/(dashboard)/coe/components/coe-exercise-utils";
import { chartCaption } from "@web/app/(main)/(dashboard)/coe/results/components/results-captions";
import {
  ResultsChart,
  type ResultsPoint,
} from "@web/app/(main)/(dashboard)/coe/results/components/results-chart";
import {
  loadExercises,
  premiumOf,
  type RegionProps,
} from "@web/app/(main)/(dashboard)/coe/results/components/results-shared";
import { axisTicks } from "@web/app/(main)/(dashboard)/components/overview-series";
import { LegendItem } from "@web/components/shared/legend-item";
import { SourceNote } from "@web/components/shared/overview";
import type { COECategory } from "@web/types";
import type { Period } from "@web/types/coe";
import { formatMonthShortName } from "@web/utils/dates/format-month";

/** Months between x ticks: each January once a period spans several years. */
const TICK_MONTHS: Record<Period, number> = {
  "12m": 2,
  "5y": 12,
  "10y": 12,
  ytd: 2,
  all: 24,
};

/** The categories switched on, in LTA's order. */
const plottedOf = (selected: string[]) =>
  COE_CATEGORIES.filter((category) => selected.includes(category));

/** One swatch class per category, matching `CATEGORY_COLOURS`. */
const LEGEND_CLASSES: Record<COECategory, string> = {
  "Category A": "bg-chart-1",
  "Category B": "bg-chart-4",
  "Category C": "bg-chart-3",
  "Category D": "bg-chart-2",
  "Category E": "bg-chart-5",
};

/** The legend for the categories switched on. */
export async function ResultsChartLegend({ searchParams }: RegionProps) {
  const { selected } = await loadExercises(searchParams);

  return (
    <div className="flex flex-wrap gap-x-4 gap-y-2">
      {plottedOf(selected).map((category) => (
        <LegendItem
          className={LEGEND_CLASSES[category]}
          key={category}
          label={category}
        />
      ))}
    </div>
  );
}

/**
 * The premium-by-exercise lines for whichever categories are switched on,
 * with a note when the axis does not reach zero.
 */
export async function ResultsChartPanel({ searchParams }: RegionProps) {
  const { exercises, period, selected } = await loadExercises(searchParams);

  const plotted = plottedOf(selected);

  const chartData: ResultsPoint[] = exercises.map((exercise) => {
    const [year, month] = exercise.month.split("-").map(Number);
    const point: ResultsPoint = {
      biddingNo: exercise.biddingNo,
      label: formatMonthShortName(exercise.month),
      monthIndex: year * 12 + month - 1,
      title: `${formatMonth(exercise.month, "short")} · ${exercise.biddingNo === 1 ? "1st" : "2nd"}`,
    };

    for (const category of plotted) {
      point[category] = premiumOf(exercise, category) ?? 0;
    }

    return point;
  });
  const ticks = axisTicks(
    chartData.flatMap((point) =>
      plotted.map((category) => Number(point[category])),
    ),
    { zero: false },
  );

  return (
    <>
      <ResultsChart
        categories={plotted}
        data={chartData}
        label={chartCaption(exercises, plotted) ?? "Premium trend"}
        tickMonths={TICK_MONTHS[period]}
        ticks={ticks}
      />
      {ticks[0] > 0 ? (
        <SourceNote>Axis does not start at zero.</SourceNote>
      ) : null}
    </>
  );
}
