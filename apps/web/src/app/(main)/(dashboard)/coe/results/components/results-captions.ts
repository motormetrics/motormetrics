import { formatCurrency } from "@motormetrics/utils/format-currency";
import {
  type CoeExercise,
  formatMonth,
} from "@web/app/(main)/(dashboard)/coe/components/coe-exercise-utils";
import type { COECategory } from "@web/types";

/**
 * The premium chart as a sentence, its accessible name. Categories A and B
 * read in dollars whenever both are plotted, as do any one or two categories,
 * e.g. "Since January 2017, Category A went from $52,301 to $115,001 and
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
