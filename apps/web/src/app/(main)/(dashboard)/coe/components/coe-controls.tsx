"use client";

import { Segment } from "@heroui-pro/react";
import {
  CATEGORY_KEYS,
  type CategoryKey,
  coeOverviewSearchParams,
  EXERCISE_RANGES,
  type ExerciseRange,
} from "@web/app/(main)/(dashboard)/coe/components/search-params";
import { useQueryState } from "nuqs";
import posthog from "posthog-js";

const captureFilter = (filter: "category" | "range", value: string) =>
  posthog.capture("dashboard_filter_changed", { filter, value });

/**
 * The COE overview's category and range. Every section already holds the
 * figures for every choice, so the controls write with `shallow: true` and a
 * switch re-renders on the client without a server round-trip, keeping the
 * page in the static shell. Reading the URL suspends during prerender, so only
 * the sections' `*Selected` wrappers call this, each inside `<Suspense>`.
 */
export function useCoeOverview() {
  const [category, setCategory] = useQueryState(
    "category",
    coeOverviewSearchParams.category.withOptions({ shallow: true }),
  );
  const [range, setRange] = useQueryState(
    "range",
    coeOverviewSearchParams.range.withOptions({ shallow: true }),
  );

  const selectCategory = (key: CategoryKey) => {
    captureFilter("category", key);
    setCategory(key);
  };

  const selectRange = (option: ExerciseRange) => {
    captureFilter("range", option);
    setRange(option);
  };

  return { category, range, selectCategory, selectRange };
}

/** In the filters panel each switch spans the row and its items share the width. */
const PANEL_SEGMENT_CLASS = "w-full";
const PANEL_ITEM_CLASS = "flex-1 px-2";

/** "Last 12", the short labels the "Exercises shown" filter fits in the sidebar. */
const RANGE_FILTER_LABELS: Record<ExerciseRange, string> = {
  "6": "Last 6",
  "12": "Last 12",
  "24": "Last 24",
};

/**
 * The Category filter in the Bidding results sidebar: the five letters in one
 * row. The selection comes in as a prop, so the prerendered fallback can draw
 * the default without reading the URL.
 */
export function CategoryFilterView({
  onSelect,
  selected,
}: {
  onSelect?: (category: CategoryKey) => void;
  selected: CategoryKey;
}) {
  return (
    <Segment
      aria-label="COE category"
      className={PANEL_SEGMENT_CLASS}
      onSelectionChange={(key) => onSelect?.(key as CategoryKey)}
      selectedKey={selected}
      size="md"
      variant="ghost"
    >
      {CATEGORY_KEYS.map((key) => (
        <Segment.Item
          aria-label={`Category ${key}`}
          className={PANEL_ITEM_CLASS}
          id={key}
          key={key}
        >
          {key}
        </Segment.Item>
      ))}
    </Segment>
  );
}

/** The Category filter on the category in the URL; render inside `<Suspense>`. */
export function CategoryFilter() {
  const { category, selectCategory } = useCoeOverview();

  return <CategoryFilterView onSelect={selectCategory} selected={category} />;
}

/** The "Exercises shown" filter in the Bidding results sidebar. */
export function RangeFilterView({
  onSelect,
  selected,
}: {
  onSelect?: (range: ExerciseRange) => void;
  selected: ExerciseRange;
}) {
  return (
    <Segment
      aria-label="Exercises shown"
      className={PANEL_SEGMENT_CLASS}
      onSelectionChange={(option) => onSelect?.(option as ExerciseRange)}
      selectedKey={selected}
      size="md"
      variant="ghost"
    >
      {EXERCISE_RANGES.map((option) => (
        <Segment.Item className={PANEL_ITEM_CLASS} id={option} key={option}>
          {RANGE_FILTER_LABELS[option]}
        </Segment.Item>
      ))}
    </Segment>
  );
}

/** The "Exercises shown" filter on the range in the URL; render inside `<Suspense>`. */
export function RangeFilter() {
  const { range, selectRange } = useCoeOverview();

  return <RangeFilterView onSelect={selectRange} selected={range} />;
}
