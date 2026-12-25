import { formatCurrency } from "@motormetrics/utils/format-currency";
import {
  biddingOrdinal,
  COE_CATEGORIES,
  type CoeExercise,
  formatExercise,
  formatMonth,
} from "@web/app/(main)/(dashboard)/coe/components/coe-exercise-utils";
import type { COECategory } from "@web/types";

/** "Categories A and C", "Category B". */
const listCategories = (categories: COECategory[]): string =>
  categories.length === 1
    ? categories[0]
    : `Categories ${categories.map((category) => category.replace("Category ", "")).join(" and ")}`;

/** "the second bidding of September 2026". */
const exerciseOf = (exercise: CoeExercise): string =>
  `the ${biddingOrdinal(exercise.biddingNo)} bidding of ${formatMonth(exercise.month)}`;

/**
 * The lead under the hero, e.g. "Every category drew more bids than COEs in
 * the second bidding of September 2026; Category E was the most contested, at
 * 1.60 bids per COE."
 */
export function demandLead(latest: CoeExercise): string | undefined {
  const rows = COE_CATEGORIES.flatMap((category) => {
    const figures = latest.results[category];
    return figures?.quota
      ? [{ category, figures, ratio: figures.bidsReceived / figures.quota }]
      : [];
  });
  const top = [...rows].sort((first, second) => second.ratio - first.ratio)[0];
  if (!top) {
    return undefined;
  }

  const allOver = rows.every(
    ({ figures }) => figures.bidsReceived > figures.quota,
  );
  const opening = allOver
    ? `Every category drew more bids than COEs in ${exerciseOf(latest)}; `
    : `In ${exerciseOf(latest)}, `;
  return `${opening}${top.category} was the most contested, at ${top.ratio.toFixed(2)} bids per COE.`;
}

/**
 * The caption over the premium chart. Categories A and B read in dollars
 * whenever both are plotted, as do any one or two categories, e.g. "Since January 2017, Category A went from $52,301 to $115,001 and
 * Category B from $54,000 to $90,001." More name only the largest and smallest
 * changes, e.g. "Since January 2017, of the categories shown, Category C rose
 * 28.8% to $92,144 and Category B fell 3.2% to $90,001."
 */
export function chartCaption(
  exercises: CoeExercise[],
  plotted: COECategory[],
): string | undefined {
  const cars: COECategory[] = ["Category A", "Category B"];
  const named = cars.every((category) => plotted.includes(category))
    ? cars
    : plotted;
  const moves = named.flatMap((category) => {
    const first = exercises.find((exercise) => exercise.results[category])
      ?.results[category]?.premium;
    const last = exercises.at(-1)?.results[category]?.premium;
    return first && last
      ? [{ category, change: (last - first) / first, first, last }]
      : [];
  });
  const start = exercises[0];
  if (!start || exercises.length < 2 || moves.length === 0) {
    return undefined;
  }

  const since = `Since ${formatMonth(start.month)}, `;
  if (moves.length <= 2) {
    const [lead, other] = moves.map(
      ({ category, first, last }, index) =>
        `${category} ${index === 0 ? "went " : ""}from ${formatCurrency(first)} to ${formatCurrency(last)}`,
    );
    return `${since}${lead}${other ? ` and ${other}` : ""}.`;
  }

  const ranked = [...moves].sort(
    (first, second) => second.change - first.change,
  );
  const [top, bottom] = [ranked[0], ranked[ranked.length - 1]].map(
    ({ category, change, last }) =>
      `${category} ${change >= 0 ? "rose" : "fell"} ${Math.abs(change * 100).toFixed(1)}% to ${formatCurrency(last)}`,
  );
  return `${since}of the categories shown, ${top} and ${bottom}.`;
}

const COUNT_WORDS = ["None", "One", "Two", "Three", "Four", "All"];

/** "Category A peaked at $139,001 (November 2026)". */
const peakOf = (
  exercises: CoeExercise[],
  category: COECategory,
): string | undefined => {
  const peak = exercises.reduce<CoeExercise | undefined>(
    (best, exercise) =>
      (exercise.results[category]?.premium ?? 0) >
      (best?.results[category]?.premium ?? 0)
        ? exercise
        : best,
    undefined,
  );
  const premium = peak?.results[category]?.premium;
  return peak && premium
    ? `${category} peaked at ${formatCurrency(premium)} (${formatMonth(peak.month)})`
    : undefined;
};

/**
 * The caption over the results table, e.g. "All five categories closed lower
 * in the second bidding of September 2026 than the exercise before. Since
 * January 2017, Category A peaked at $139,001 (November 2026) and Category B
 * peaked at $150,001 (October 2023)."
 */
export function exercisesCaption(exercises: CoeExercise[]): string | undefined {
  const start = exercises[0];
  const latest = exercises.at(-1);
  const previous = exercises.at(-2);
  if (!start || !latest || !previous) {
    return undefined;
  }

  const fell = COE_CATEGORIES.filter((category) => {
    const now = latest.results[category]?.premium;
    const before = previous.results[category]?.premium;
    return now !== undefined && before !== undefined && now < before;
  }).length;
  const count = `${COUNT_WORDS[fell]}${fell === COE_CATEGORIES.length ? "" : " of the"} five categories`;
  const lower = `${count} closed lower in ${exerciseOf(latest)} than the exercise before.`;
  const peaks = [
    peakOf(exercises, "Category A"),
    peakOf(exercises, "Category B"),
  ].filter((peak) => peak !== undefined);

  return peaks.length > 0
    ? `${lower} Since ${formatMonth(start.month)}, ${peaks.join(" and ")}.`
    : lower;
}

/**
 * The caption over the records, e.g. "Category E holds the highest premium on
 * record, $158,004 in the second bidding, October 2023; Category A set its
 * record in 2026."
 */
export function recordsCaption(
  highs: Partial<Record<COECategory, CoeExercise>>,
  latestYear: string,
): string | undefined {
  const records = COE_CATEGORIES.flatMap((category) => {
    const exercise = highs[category];
    const premium = exercise?.results[category]?.premium;
    return exercise && premium ? [{ category, exercise, premium }] : [];
  });
  const top = [...records].sort(
    (first, second) => second.premium - first.premium,
  )[0];
  if (!top) {
    return undefined;
  }

  const recent = records
    .filter(({ exercise }) => exercise.month.startsWith(latestYear))
    .map(({ category }) => category);
  const recentNote =
    recent.length === 0
      ? ""
      : `; ${listCategories(recent)} set ${recent.length === 1 ? "its record" : "their records"} in ${latestYear}`;

  return `${top.category} holds the highest premium on record, ${formatCurrency(top.premium)} in the ${formatExercise(top.exercise).charAt(0).toLowerCase()}${formatExercise(top.exercise).slice(1)}${recentNote}.`;
}
