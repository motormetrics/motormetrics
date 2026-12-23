import { db } from "@motormetrics/database/client";
import { getCarsMonths } from "@web/queries/cars/filter-options";

/**
 * Get the latest month with car registration data.
 *
 * Read off the cached months list rather than cached on its own, so a month
 * select and the figures beside it cannot be a release apart.
 */
export async function getCarsLatestMonth(): Promise<string | null> {
  const [latest] = await getCarsMonths();

  return latest?.month ?? null;
}

/**
 * Get the latest car record's month, straight from the database.
 *
 * Used by the cars workflow to pick the month to revalidate. It runs before
 * the tags are busted, when `getCarsLatestMonth()` still returns the month
 * before the ingest.
 */
export async function getCarsLatestRecord() {
  return db.query.cars.findFirst({
    columns: { month: true },
    orderBy: { month: "desc" },
  });
}
