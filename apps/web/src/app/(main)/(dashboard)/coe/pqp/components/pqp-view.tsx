import { toCategory } from "@web/app/(main)/(dashboard)/coe/components/coe-exercise-utils";
import { renewalSeries } from "@web/app/(main)/(dashboard)/coe/pqp/components/pqp-captions";
import {
  loadSearchParams,
  type PQPCategoryKey,
} from "@web/app/(main)/(dashboard)/coe/pqp/search-params";
import { getPQPOverview, PQP_REPORTED_CATEGORIES } from "@web/queries/coe";
import { getCarCoeRevalidations } from "@web/queries/coe-revalidation/cars";
import type { Pqp } from "@web/types/coe";
import type { SearchParams } from "nuqs/server";
import { cache } from "react";

export interface PQPPageProps {
  searchParams: Promise<SearchParams>;
}

/** `A` → `Category A`, the key the query and the types use. */
export const categoryName = (key: PQPCategoryKey) =>
  toCategory(key) as keyof Pqp.Rates;

/**
 * The published rates, which read no search params.
 * Everything here is cached, so parts built only on it need no boundary.
 */
export const loadPqpData = cache(async () => {
  const [overview, revalidations] = await Promise.all([
    getPQPOverview(),
    getCarCoeRevalidations(),
  ]);
  // The query returns the months newest first; the page reads oldest first.
  const ascending = [...overview.trendData].sort((a, b) =>
    a.month.localeCompare(b.month),
  );
  const premiums = new Map(
    overview.comparison.map((row) => [row.category, row.latestPremium]),
  );

  return {
    ...overview,
    ascending,
    latestPremium: (key: PQPCategoryKey) =>
      premiums.get(categoryName(key)) ?? 0,
    revalidations,
  };
});

/**
 * The cached data with the selection in the URL applied. A ten-year renewal
 * costs the full PQP and a five-year renewal half of it, so the term scales
 * the rates rather than selecting different figures.
 */
export const loadPqpView = cache(
  async (searchParams: Promise<SearchParams>) => {
    const [{ term, trend }, data] = await Promise.all([
      loadSearchParams(searchParams),
      loadPqpData(),
    ]);
    const factor = term === "5" ? 0.5 : 1;
    const renewals = renewalSeries(
      data.revalidations,
      PQP_REPORTED_CATEGORIES,
      term,
    );

    return { ...data, factor, renewals, term, trend };
  },
);
