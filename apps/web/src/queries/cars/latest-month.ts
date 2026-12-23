import { db } from "@motormetrics/database/client";
import { cacheLife, cacheTag } from "next/cache";

/**
 * Get the latest month with car registration data
 */
export async function getCarsLatestMonth(): Promise<string | null> {
  "use cache: remote";
  cacheLife("max");
  cacheTag("cars:months");

  const result = await getCarsLatestRecord();

  return result?.month ?? null;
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
