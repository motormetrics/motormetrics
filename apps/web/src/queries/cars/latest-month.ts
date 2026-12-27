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
