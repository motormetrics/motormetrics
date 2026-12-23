import { db } from "@motormetrics/database/client";
import { cars } from "@motormetrics/database/schema";
import { asc, lte, sql } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

/**
 * Window-based reads for the make detail page.
 *
 * The page lets the reader pick a period — this month, year to date, the last
 * twelve months — anchored on the selected month rather than on the latest one.
 * `getMonthlyRegistrationTotals()` counts back from the latest month instead,
 * so it cannot answer "the twelve months ending in March 2024"; these take an
 * explicit `YYYY-MM` window and are shared by the headline, the rank and the
 * month-by-month table.
 */

export interface MakeCrossTabRow {
  count: number;
  fuelType: string;
  month: string;
  vehicleType: string;
}

/** One make's cars of one fuel type and vehicle type, counted by month. */
interface RegistrationLine {
  counts: Record<string, number>;
  fuelType: string;
  make: string;
  vehicleType: string;
}

/**
 * Every make's registrations up to `latestMonth`, as one shared entry.
 *
 * The queries below each cache a small slice. A slice nobody has opened since
 * the last deployment is cut from this entry instead of queried, so a
 * deployment costs Neon one query rather than one per make, fuel type and
 * period.
 *
 * Months are nested under each line to keep the entry around 0.3 MB. The same
 * 18,000 cells as flat rows come to about 1.8 MB, and 2 MB is the limit.
 */
async function getRegistrationLines(
  latestMonth: string,
): Promise<RegistrationLine[]> {
  "use cache: remote";
  cacheLife("max");
  // Every tag a slice below carries for all makes, so revalidating one of them
  // rebuilds this entry too and not just the slice.
  cacheTag("cars:makes", "cars:monthly-totals", "cars:annual");

  const rows = await db
    .select({
      count: sql<number>`sum(${cars.number})`.mapWith(Number),
      fuelType: cars.fuelType,
      make: cars.make,
      month: cars.month,
      vehicleType: cars.vehicleType,
    })
    .from(cars)
    .where(lte(cars.month, latestMonth))
    .groupBy(cars.make, cars.fuelType, cars.vehicleType, cars.month)
    .orderBy(asc(cars.make));

  const lines = new Map<string, RegistrationLine>();
  for (const { count, fuelType, make, month, vehicleType } of rows) {
    if (count <= 0) {
      continue;
    }
    const key = JSON.stringify([make, fuelType, vehicleType]);
    const line = lines.get(key) ?? { counts: {}, fuelType, make, vehicleType };
    line.counts[month] = count;
    lines.set(key, line);
  }

  return [...lines.values()];
}

export interface RegistrationCell extends MakeCrossTabRow {
  make: string;
}

/**
 * Every make's `(month, fuel type, vehicle type)` cells up to `latestMonth`.
 * Call it only from a `"use cache: remote"` function: it unpacks the whole
 * shared entry on each call.
 */
export async function getRegistrationCells(
  latestMonth: string,
): Promise<RegistrationCell[]> {
  const lines = await getRegistrationLines(latestMonth);

  return lines.flatMap(({ counts, ...line }) =>
    Object.entries(counts).map(([month, count]) => ({ ...line, count, month })),
  );
}

/**
 * Every `(month, fuel type, vehicle type)` cell for one make, across all of
 * history, newest month first.
 *
 * One entry rather than one per period: a single make's rows are a few hundred
 * at most and every figure the page needs — the headline, the mix table, the
 * monthly series, the year-earlier comparison — is a sum over a subset of them.
 *
 * `latestMonth` is the newest month to include. Being part of the cache key,
 * it keeps the rows in step with the month the caller labels them with.
 */
export async function getMakeCrossTab(
  make: string,
  latestMonth: string,
): Promise<MakeCrossTabRow[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag(`cars:make:${make}`, "cars:makes");

  const name = make.toLowerCase();
  const cells = await getRegistrationCells(latestMonth);

  return cells
    .filter((cell) => cell.make.toLowerCase() === name)
    .map(({ count, fuelType, month, vehicleType }) => ({
      count,
      fuelType,
      month,
      vehicleType,
    }))
    .sort((a, b) => b.month.localeCompare(a.month));
}

export interface MakePeriodTotal {
  count: number;
  make: string;
}

/**
 * Every make's registrations over a month window, highest first — the ranking
 * behind the page's rank cell, market share and peer list. `latestMonth` is the
 * newest month with data, whatever the window, so every window reads the same
 * shared entry.
 */
export async function getMakeTotalsInRange(
  start: string,
  end: string,
  latestMonth: string,
): Promise<MakePeriodTotal[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("cars:makes");

  const totals = new Map<string, number>();
  for (const { count, make, month } of await getRegistrationCells(
    latestMonth,
  )) {
    if (month >= start && month <= end) {
      totals.set(make, (totals.get(make) ?? 0) + count);
    }
  }

  return [...totals]
    .map(([make, count]) => ({ count, make }))
    .sort((a, b) => b.count - a.count);
}

export interface MarketMonthlyTotal {
  month: string;
  total: number;
}

/**
 * All-cars registrations per month across a window, oldest first. The make's
 * own figures are read against these in the month-by-month table. `latestMonth`
 * is the newest month with data, as in `getMakeTotalsInRange()`.
 */
export async function getMarketMonthlyTotals(
  start: string,
  end: string,
  latestMonth: string,
): Promise<MarketMonthlyTotal[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("cars:monthly-totals");

  const totals = new Map<string, number>();
  for (const { count, month } of await getRegistrationCells(latestMonth)) {
    if (month >= start && month <= end) {
      totals.set(month, (totals.get(month) ?? 0) + count);
    }
  }

  return [...totals]
    .map(([month, total]) => ({ month, total }))
    .sort((a, b) => a.month.localeCompare(b.month));
}
