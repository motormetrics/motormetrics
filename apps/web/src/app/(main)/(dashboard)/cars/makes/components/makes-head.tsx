import { periodLabel } from "@web/app/(main)/(dashboard)/cars/makes/components/make-rows";
import { loadSearchParams } from "@web/app/(main)/(dashboard)/cars/makes/search-params";
import { getCarsLatestMonth } from "@web/queries/cars";
import type { SearchParams } from "nuqs/server";

/** The period the page reports on, under the title. It follows `?range=`. */
export async function MakesPeriod({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const [{ range }, latestMonth] = await Promise.all([
    loadSearchParams(searchParams),
    getCarsLatestMonth(),
  ]);

  return latestMonth ? periodLabel(latestMonth, range) : null;
}
