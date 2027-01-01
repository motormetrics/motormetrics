"use client";

import { cn } from "@heroui/react";
import { formatCurrency } from "@motormetrics/utils/format-currency";
import {
  COE_CATEGORIES,
  changeRatio,
  formatMonth,
} from "@web/app/(main)/(dashboard)/coe/components/coe-exercise-utils";
import { CategoryHeader } from "@web/app/(main)/(dashboard)/coe/results/components/category-header";
import {
  EXERCISE_CELL,
  EXERCISE_ROW,
  PHONE_HIDDEN,
} from "@web/app/(main)/(dashboard)/coe/results/components/row-styles";
import { ShowMoreRows } from "@web/app/(main)/(dashboard)/coe/results/components/show-more-rows";
import { CostTrendChip } from "@web/components/shared/cost-trend-chip";
import type { COECategory } from "@web/types";

/** One exercise's closing premiums, in the order of `COE_CATEGORIES`. */
export interface ExercisePremiums {
  biddingNo: number;
  month: string;
  premiums: (number | null)[];
}

/** One exercise, with each category's change on the exercise before. */
function ExerciseRow({
  earlier,
  exercise,
  hiddenOnPhones,
  isLatest,
}: {
  earlier?: ExercisePremiums;
  exercise: ExercisePremiums;
  hiddenOnPhones: COECategory[];
  isLatest: boolean;
}) {
  return (
    <li className={cn(EXERCISE_ROW, isLatest && "bg-surface-secondary")}>
      <span className="flex min-w-0 flex-1 flex-col gap-px">
        <span className="whitespace-nowrap font-semibold text-sm">
          <span className="@max-2xl:hidden">{formatMonth(exercise.month)}</span>
          <span className="@2xl:hidden">
            {formatMonth(exercise.month, "short")}
          </span>
        </span>
        <span className="text-muted text-xs">
          {exercise.biddingNo === 1 ? "1st" : "2nd"}
          <span className="@max-2xl:hidden"> bidding exercise</span>
        </span>
      </span>
      {COE_CATEGORIES.map((category, index) => {
        const premium = exercise.premiums[index];
        const earlierPremium = earlier?.premiums[index];
        return (
          <span
            className={cn(
              EXERCISE_CELL,
              hiddenOnPhones.includes(category) && "@max-2xl:hidden",
            )}
            key={category}
          >
            <span className="font-semibold @max-2xl:text-sm text-base tabular-nums">
              {premium === null ? "—" : formatCurrency(premium)}
            </span>
            <span className="text-muted text-xs tabular-nums">
              {premium !== null && earlierPremium ? (
                <CostTrendChip
                  changeRatio={changeRatio(premium, earlierPremium)}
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
}

/**
 * The exercises as rows, most recent first. The rows are drawn here from plain
 * figures rather than sent ready-made: ten years is some 240 exercises, and
 * their markup is many times the size of the numbers in it. Each row is a
 * component, so only the rows on screen are formatted.
 */
export function ExerciseRows({
  exercises,
  hiddenOnPhones = PHONE_HIDDEN,
}: {
  /** Oldest first. */
  exercises: ExercisePremiums[];
  hiddenOnPhones?: COECategory[];
}) {
  const rows = exercises
    .map((exercise, index) => ({ exercise, earlier: exercises[index - 1] }))
    .reverse()
    .map(({ earlier, exercise }, position) => (
      <ExerciseRow
        earlier={earlier}
        exercise={exercise}
        hiddenOnPhones={hiddenOnPhones}
        isLatest={position === 0}
        key={`${exercise.month}:${exercise.biddingNo}`}
      />
    ));

  return (
    <ShowMoreRows
      header={
        <CategoryHeader hiddenOnPhones={hiddenOnPhones} label="Exercise" />
      }
      initial={12}
      lessLabel="Show 12 exercises"
      moreLabel={`Show all ${rows.length} exercises`}
      noun="exercises"
      rows={rows}
    >
      <span className="@2xl:hidden">
        Every category appears on wider screens. To see Category C or D here,
        choose up to three categories in Filters.
      </span>
    </ShowMoreRows>
  );
}
