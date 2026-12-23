import { toCategory } from "@web/app/(main)/(dashboard)/coe/components/coe-exercise-utils";
import { loadSearchParams } from "@web/app/(main)/(dashboard)/coe/premiums/search-params";
import {
  getCategoryExercises,
  getCoeMonths,
  getExercisePair,
} from "@web/queries/coe";
import type { COECategory } from "@web/types";
import { cacheLife, cacheTag } from "next/cache";
import type { SearchParams } from "nuqs/server";
import { cache, Suspense } from "react";

export interface PremiumsPageProps {
  searchParams: Promise<SearchParams>;
}

/**
 * The selected exercise with the one before it, and the category's whole
 * series. One entry, so a new exercise reaches both at once: apart, the page
 * could name the new exercise above the old one's premium.
 */
async function getPremiumExercises(category: COECategory, month?: string) {
  "use cache: remote";
  cacheLife("max");
  cacheTag("coe:results");

  const [pair, allExercises] = await Promise.all([
    getExercisePair(month),
    getCategoryExercises(category),
  ]);

  return { ...pair, allExercises };
}

/**
 * The latest month with results at or before the requested one, which is the
 * month `getExercisePair` would read anyway. The URL can hold any text, and
 * each distinct argument is a lasting entry in the shared cache.
 */
async function resolveMonth(requested: string | null) {
  if (!requested) {
    return undefined;
  }

  const months = await getCoeMonths();
  return months.find(({ month }) => month <= requested)?.month;
}

/**
 * Everything the page's dynamic parts derive from: the selection in the URL,
 * the selected exercise, and the category's series truncated to it. Cached per
 * request so each part that awaits the URL shares one load.
 */
export const loadPremiumsView = cache(
  async (searchParams: Promise<SearchParams>) => {
    const {
      category: categoryKey,
      month: requestedMonth,
      range,
    } = await loadSearchParams(searchParams);
    const category = toCategory(categoryKey);

    const { allExercises, current, previous } = await getPremiumExercises(
      category,
      await resolveMonth(requestedMonth),
    );
    if (!current) {
      return null;
    }

    // The selected exercise can sit mid-history when a month is picked, so the
    // series is truncated to it before anything is derived.
    const currentIndex = allExercises.findIndex(
      ({ biddingNo, month: exerciseMonth }) =>
        exerciseMonth === current.month && biddingNo === current.biddingNo,
    );
    const history =
      currentIndex >= 0
        ? allExercises.slice(0, currentIndex + 1)
        : allExercises;
    const latest = history.at(-1);
    if (!latest) {
      return null;
    }

    return {
      allExercises,
      category,
      categoryKey,
      current,
      history,
      latest,
      previous,
      range,
      year: Number(latest.month.slice(0, 4)),
    };
  },
);

/**
 * "Category B", for headings that name the selection. The fallback is the
 * default category, so the static shell reads the same as the default view.
 */
export function SelectedCategory({ searchParams }: PremiumsPageProps) {
  return (
    <Suspense fallback="Category A">
      <CategoryName searchParams={searchParams} />
    </Suspense>
  );
}

async function CategoryName({ searchParams }: PremiumsPageProps) {
  const { category } = await loadSearchParams(searchParams);
  return toCategory(category);
}
