import { shiftMonth, trailingMonths } from "@web/utils/dates/month-arithmetic";

interface MonthlyCount {
  month: string;
  make: string;
  count: number;
}
export interface RaceFrame {
  month: string;
  leaders: { make: string; count: number; rank: number }[];
  passes: { make: string; passed: string; gap: number }[];
}

export function buildRace(rows: MonthlyCount[]): RaceFrame[] {
  const months = Map.groupBy(rows, (row) => row.month);
  const frames: RaceFrame[] = [];
  const history: Map<string, number>[] = [];
  for (const month of [...months.keys()].sort()) {
    const windowMonths = trailingMonths(month, 12);
    if (!windowMonths.every((key) => months.has(key))) continue;
    const totals = new Map<string, number>();
    for (const key of windowMonths) {
      for (const { make, count } of months.get(key) ?? [])
        totals.set(make, (totals.get(make) ?? 0) + count);
    }
    const sorted = [...totals].sort(
      ([a, left], [b, right]) => right - left || a.localeCompare(b),
    );
    const leaders = sorted.slice(0, 10).map(([make, count]) => ({
      make,
      count,
      rank: sorted.findIndex((entry) => entry[1] === count) + 1,
    }));
    const passes: RaceFrame["passes"] = [];
    const previous = frames.at(-1);
    if (previous && previous.month !== shiftMonth(month, -1))
      history.length = 0;
    // Compare with the previous top ten, including makes displaced this
    // month. Look through ties to the last strict order, never across gaps.
    for (const { make, count } of leaders) {
      for (const { make: passed } of previous?.leaders ?? []) {
        const gap = count - (totals.get(passed) ?? 0);
        if (gap <= 0) continue;
        const prior = history.findLast(
          (values) => (values.get(make) ?? 0) !== (values.get(passed) ?? 0),
        );
        if (prior && (prior.get(make) ?? 0) < (prior.get(passed) ?? 0))
          passes.push({ make, passed, gap });
      }
    }
    history.push(totals);
    frames.push({ month, leaders, passes });
  }
  return frames;
}
