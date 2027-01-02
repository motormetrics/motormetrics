import { Typography } from "@heroui/react";
import {
  biddingOrdinal,
  formatExercise,
  formatMonth,
  groupByExercise,
  nextExercise,
  summariseExercise,
} from "@web/app/(main)/(dashboard)/coe/components/coe-exercise-utils";
import { loadCoeOverview } from "@web/app/(main)/(dashboard)/coe/components/overview-loader";
import { SourceNote } from "@web/components/shared/overview";
import { getCoeResults } from "@web/queries/coe";

/** "First bidding, November 2026", under the title. */
export async function CoeExerciseName() {
  const data = await loadCoeOverview();

  return data ? formatExercise(data.latest) : null;
}

/**
 * How Categories A and B moved, and since when they were last as high or low,
 * under the category cards.
 */
export async function CoeSummary() {
  const summary = summariseExercise(groupByExercise(await getCoeResults()));

  return summary ? (
    <Typography.Paragraph className="tabular-nums" color="muted" size="sm">
      {summary}
    </Typography.Paragraph>
  ) : null;
}

/** The source and the next exercise, at the foot of the page. */
export async function CoeSource() {
  const data = await loadCoeOverview();
  const next = data ? nextExercise(data.latest) : undefined;

  return (
    <SourceNote>
      Source: LTA via DataMall.
      {next
        ? ` Next exercise: ${biddingOrdinal(next.biddingNo)} bidding, ${formatMonth(next.month)}.`
        : null}
    </SourceNote>
  );
}
