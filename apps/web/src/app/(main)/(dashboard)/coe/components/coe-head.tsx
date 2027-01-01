import {
  biddingOrdinal,
  formatExercise,
  formatMonth,
  nextExercise,
} from "@web/app/(main)/(dashboard)/coe/components/coe-exercise-utils";
import { loadCoeOverview } from "@web/app/(main)/(dashboard)/coe/components/overview-loader";
import { SourceNote } from "@web/components/shared/overview";

/** "First bidding, November 2026", under the title and beside section heads. */
export async function CoeExerciseName() {
  const data = await loadCoeOverview();

  return data ? formatExercise(data.latest) : null;
}

/** The source and the next exercise, under the category cards. */
export async function CoeSource() {
  const data = await loadCoeOverview();
  const next = data ? nextExercise(data.latest) : undefined;

  return (
    <SourceNote>
      Source: LTA via DataMall.
      {next
        ? ` Next exercise: ${biddingOrdinal(next.biddingNo)} bidding, ${formatMonth(next.month)}. Results appear here once LTA confirms them after the 16:00 close.`
        : null}{" "}
      The bar under each premium runs from the low to the high of the exercises
      shown.
    </SourceNote>
  );
}
