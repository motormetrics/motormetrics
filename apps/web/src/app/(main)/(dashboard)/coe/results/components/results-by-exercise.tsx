import { COE_CATEGORIES } from "@web/app/(main)/(dashboard)/coe/components/coe-exercise-utils";
import { ExerciseRows } from "@web/app/(main)/(dashboard)/coe/results/components/exercise-rows";
import { exercisesCaption } from "@web/app/(main)/(dashboard)/coe/results/components/results-captions";
import {
  loadExercises,
  premiumOf,
  type RegionProps,
} from "@web/app/(main)/(dashboard)/coe/results/components/results-shared";

import { hiddenOnPhonesFor } from "@web/app/(main)/(dashboard)/coe/results/components/row-styles";

/** The results table's caption, over the exercises in the period. */
export async function ResultsByExerciseCaption({ searchParams }: RegionProps) {
  const { exercises } = await loadExercises(searchParams);

  return exercisesCaption(exercises) ?? null;
}

/**
 * Every exercise in the period, most recent first, with each category's
 * change on the exercise before. The first twelve show until expanded.
 */
export async function ResultsByExercise({ searchParams }: RegionProps) {
  const { exercises, selected } = await loadExercises(searchParams);

  if (exercises.length === 0) {
    return null;
  }

  return (
    <ExerciseRows
      exercises={exercises.map((exercise) => ({
        biddingNo: exercise.biddingNo,
        month: exercise.month,
        premiums: COE_CATEGORIES.map(
          (category) => premiumOf(exercise, category) ?? null,
        ),
      }))}
      hiddenOnPhones={hiddenOnPhonesFor(selected)}
    />
  );
}
