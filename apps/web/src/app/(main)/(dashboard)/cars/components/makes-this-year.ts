import {
  type DimensionStat,
  getDimensionStats,
} from "@web/queries/cars/dimension-stats";
import { getCarsLatestMonth } from "@web/queries/cars/latest-month";
import { makeLabel } from "@web/remotion/race";
import { formatMonthName } from "@web/utils/dates/format-month";

/** The year to date by make, largest first, up to the latest month on record. */
export interface MakesThisYear {
  month: string;
  makes: Pick<DimensionStat, "count" | "name" | "share">[];
}

export async function loadMakesThisYear(): Promise<MakesThisYear | undefined> {
  const month = await getCarsLatestMonth();
  if (!month) {
    return undefined;
  }

  const makes = await getDimensionStats("make", month);

  return makes.length > 0 ? { makes, month } : undefined;
}

const formatCount = (value: number) => value.toLocaleString("en-SG");

/**
 * The search snippet for the page: the leading make this year against the
 * whole market, e.g. "BYD leads Singapore's new car registrations in 2026,
 * with 12,297 of 49,717 to November."
 */
export function describeMakesThisYear({ makes, month }: MakesThisYear): string {
  const [leader] = makes;
  const total = makes.reduce((sum, make) => sum + make.count, 0);

  return `${makeLabel(leader.name)} leads Singapore's new car registrations in ${month.slice(0, 4)}, with ${formatCount(leader.count)} of ${formatCount(total)} to ${formatMonthName(month)}. See all ${makes.length} makes, fuel types and vehicle types, from LTA data.`;
}
