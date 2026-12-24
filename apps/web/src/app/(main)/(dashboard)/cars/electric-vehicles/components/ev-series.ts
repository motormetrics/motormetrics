import type {
  Powertrain,
  Range,
} from "@web/app/(main)/(dashboard)/cars/electric-vehicles/search-params";
import { EV_FUEL_TYPES } from "@web/config";
import type {
  EvMarketShare,
  EvMonthlyTrend,
  FuelTypeData,
} from "@web/queries/cars";
import type { FuelType, Make } from "@web/types/cars";
import {
  formatMonthLabel,
  formatMonthName,
} from "@web/utils/dates/format-month";

/** Number of months each range keeps; `null` keeps the whole series. */
const RANGE_MONTHS: Record<Range, number | null> = {
  "1Y": 12,
  "3Y": 36,
  All: null,
};

/**
 * Index of `month` in an ascending month series.
 *
 * Falls back to the newest month at or before the requested one, and to the
 * newest month overall — the month picker is fed the full car-registration
 * month list, which runs ahead of the months that carry EV rows.
 */
export function resolveMonthIndex(months: string[], month: string): number {
  if (months.length === 0) {
    return -1;
  }

  const exact = months.indexOf(month);
  if (exact !== -1) {
    return exact;
  }

  let fallback = -1;
  for (const [index, candidate] of months.entries()) {
    if (candidate <= month) {
      fallback = index;
    }
  }

  return fallback === -1 ? months.length - 1 : fallback;
}

/** Registrations for one powertrain in a month, or the electrified total. */
export function powertrainTotal(
  point: EvMonthlyTrend,
  powertrain: Powertrain,
): number {
  switch (powertrain) {
    case "bev":
      return point.BEV;
    case "phev":
      return point.PHEV;
    case "hybrid":
      return point.Hybrid;
    default:
      return point.BEV + point.PHEV + point.Hybrid;
  }
}

/** The window a range tab shows: `range` months ending at `endIndex`. */
export function sliceRange<Item>(
  series: Item[],
  endIndex: number,
  range: Range,
): Item[] {
  if (endIndex < 0) {
    return [];
  }

  const months = RANGE_MONTHS[range];
  const start = months === null ? 0 : Math.max(0, endIndex - months + 1);

  return series.slice(start, endIndex + 1);
}

export { changeRatio } from "@web/utils/change-ratio";

/**
 * Battery-electric share of all new car registrations, one entry per month of
 * `trend`.
 *
 * `getEvMarketShare()` already reports a share, but it counts hybrids as EVs.
 * The hero and the adoption chart both headline battery-electric alone, so the
 * share is recomputed from the BEV column against that query's month totals.
 */
export function batteryElectricShares(
  trend: EvMonthlyTrend[],
  marketShare: EvMarketShare[],
): number[] {
  const registrationsByMonth = new Map(
    marketShare.map((row) => [row.month, row.totalCount]),
  );

  return trend.map((point) => {
    const total = registrationsByMonth.get(point.month);
    return total ? (point.BEV / total) * 100 : 0;
  });
}

export interface ElectricYear {
  /** Battery-electric registrations. */
  count: number;
  /** First and last month counted, `yyyy-MM`. */
  first: string;
  last: string;
  /** Share of the year's new cars, 0-100. */
  share: number;
  /** Every new car in the same months. */
  total: number;
  year: string;
}

/**
 * Battery-electric registrations per year, newest first. A year's share
 * divides its electric cars by its new cars, rather than averaging the monthly
 * shares.
 */
export function electricByYear(
  trend: EvMonthlyTrend[],
  marketShare: EvMarketShare[],
): ElectricYear[] {
  const registrationsByMonth = new Map(
    marketShare.map((row) => [row.month, row.totalCount]),
  );
  const years = new Map<string, ElectricYear>();

  for (const { BEV, month } of trend) {
    const year = month.slice(0, 4);
    const entry = years.get(year);
    const count = (entry?.count ?? 0) + BEV;
    const total = (entry?.total ?? 0) + (registrationsByMonth.get(month) ?? 0);
    years.set(year, {
      count,
      first: entry?.first ?? month,
      last: month,
      share: total > 0 ? (count / total) * 100 : 0,
      total,
      year,
    });
  }

  return [...years.values()].reverse();
}

export interface RegistrationSegment {
  colour: string;
  label: string;
  /** Share of the month's registrations, 0-100. */
  share: number;
  value: number;
}

/**
 * Split a month's car registrations into the powertrains the comp's bar shows.
 *
 * `total` is every registration that month, so the trailing segment absorbs
 * petrol, diesel and anything else LTA reports.
 */
export function buildRegistrationSplit(
  point: EvMonthlyTrend,
  total: number,
  segmentColours: { colour: string; key: Powertrain; label: string }[],
  combustion: { colour: string; label: string },
): RegistrationSegment[] {
  const divisor = total || 1;
  const electrified = point.BEV + point.PHEV + point.Hybrid;

  const segments = segmentColours.map(({ colour, key, label }) => {
    const value = powertrainTotal(point, key);
    return { colour, label, share: (value / divisor) * 100, value };
  });

  const remainder = Math.max(total - electrified, 0);

  return [
    ...segments,
    {
      colour: combustion.colour,
      label: combustion.label,
      share: (remainder / divisor) * 100,
      value: remainder,
    },
  ];
}

/**
 * Battery-electric registrations per make from January of the selected
 * month's year up to and including that month.
 *
 * `getFuelTypeData()` matches its fuel type with a wildcard pattern, so the
 * rows are re-filtered on an exact `fuelType` match before summing.
 */
export function yearToDateMakes(
  rows: FuelTypeData["data"],
  included: readonly string[],
  month: string,
): Make[] {
  const start = `${month.slice(0, 4)}-01`;
  const totals = new Map<string, number>();

  for (const row of rows) {
    if (
      !included.includes(row.fuelType) ||
      row.month < start ||
      row.month > month
    ) {
      continue;
    }
    totals.set(row.make, (totals.get(row.make) ?? 0) + row.count);
  }

  return Array.from(totals, ([make, count]) => ({ make, count }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count || a.make.localeCompare(b.make));
}

/**
 * The summary line under the EV makes leaderboard, e.g. "From January to
 * September 2026, 2,920 electric cars were registered; BMW led with
 * 1,204, ahead of Mercedes-Benz and Audi." Plain text gives search engines
 * the year's figures as a sentence, not only as table cells.
 *
 * `makes` is the full year-to-date ranking from `yearToDateMakes`, so the
 * total counts every make, not just the ones the leaderboard shows.
 */
export function summariseLeaderboard(
  makes: Make[],
  month: string,
): string | undefined {
  const [leader, ...runnersUp] = makes;
  if (!leader) {
    return undefined;
  }

  const total = makes.reduce((sum, { count }) => sum + count, 0);
  const period = month.endsWith("-01")
    ? `In ${formatMonthLabel(month)}`
    : `From January to ${formatMonthName(month)} ${month.slice(0, 4)}`;
  const ahead = runnersUp
    .slice(0, 2)
    .map(({ make }) => make)
    .join(" and ");

  return `${period}, ${total.toLocaleString("en-SG")} electric cars were registered; ${leader.make} led with ${leader.count.toLocaleString("en-SG")}${ahead ? `, ahead of ${ahead}` : ""}.`;
}

/**
 * Battery-electric registrations per make for a single month, from the
 * per-fuel-type breakdown `getTopMakesByFuelType()` returns.
 *
 * The homepage's electric momentum block ranks the month's EV makes from
 * this; the EV overview's leaderboard is year to date and uses
 * `yearToDateMakes` instead.
 */
export function batteryElectricMakes(fuelTypes: FuelType[]): Make[] {
  const totals = new Map<string, number>();

  for (const entry of fuelTypes) {
    if (!(EV_FUEL_TYPES.BEV as readonly string[]).includes(entry.fuelType)) {
      continue;
    }

    for (const { make, count } of entry.makes) {
      totals.set(make, (totals.get(make) ?? 0) + count);
    }
  }

  return Array.from(totals, ([make, count]) => ({ make, count }))
    .filter(({ count }) => count > 0)
    .sort((a, b) => b.count - a.count || a.make.localeCompare(b.make));
}
