import { exerciseName } from "@web/app/(main)/(dashboard)/components/market-copy";
import { getCategoryExercises } from "@web/queries/coe";
import { formatMonthLabel } from "@web/utils/dates/format-month";
import { getLatestMonth } from "@web/utils/dates/months";

/**
 * The line under the title: how far each dataset runs, e.g. "COE to the first
 * bidding, November 2026 · Registrations to October 2026".
 */
export async function MarketAsOf() {
  const [month, categoryA] = await Promise.all([
    getLatestMonth("cars"),
    getCategoryExercises("Category A"),
  ]);
  const latest = categoryA.at(-1);

  return (
    <>
      {latest ? `COE to the ${exerciseName(latest)} · ` : ""}
      Registrations to {formatMonthLabel(month)}
    </>
  );
}
