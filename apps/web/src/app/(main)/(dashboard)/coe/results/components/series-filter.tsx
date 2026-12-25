"use client";

import { Checkbox, CheckboxGroup, cn } from "@heroui/react";
import { COE_CATEGORIES } from "@web/app/(main)/(dashboard)/coe/components/coe-exercise-utils";
import { coeSearchParams } from "@web/app/(main)/(dashboard)/coe/search-params";
import type { COECategory } from "@web/types";
import { useQueryState } from "nuqs";
import posthog from "posthog-js";
import { useTransition } from "react";

/**
 * One chart colour per category. A and B are the pair shown first, so they
 * take the home page's two shades: `--chart-1` and `--chart-2` are too close
 * to tell two long lines apart.
 */
export const CATEGORY_COLOURS: Record<COECategory, string> = {
  "Category A": "var(--chart-1)",
  "Category B": "var(--chart-4)",
  "Category C": "var(--chart-3)",
  "Category D": "var(--chart-2)",
  "Category E": "var(--chart-5)",
};

/**
 * The Categories checklist in the sidebar, which adds and removes series from
 * the premium trend. At least one stays on.
 *
 * Writes to the URL with `shallow: false`, so the server sends only the series
 * that are on to the chart.
 */
export function SeriesFilter() {
  const [isPending, startTransition] = useTransition();
  const [selected, setSelected] = useQueryState(
    "categories",
    coeSearchParams.categories.withOptions({ shallow: false, startTransition }),
  );

  const onChange = (values: string[]) => {
    const next = COE_CATEGORIES.filter((category) => values.includes(category));
    // The chart needs a series, so unticking the last one is ignored.
    if (next.length === 0) {
      return;
    }
    const toggled = COE_CATEGORIES.find(
      (category) => selected.includes(category) !== next.includes(category),
    );
    posthog.capture("dashboard_filter_changed", {
      filter: "series",
      value: toggled,
    });
    setSelected(next);
  };

  return (
    <CheckboxGroup
      aria-label="Categories plotted"
      className={cn(isPending && "opacity-70")}
      onChange={onChange}
      value={selected}
    >
      {COE_CATEGORIES.map((category) => (
        <Checkbox key={category} value={category}>
          <Checkbox.Content>
            <Checkbox.Control>
              <Checkbox.Indicator />
            </Checkbox.Control>
            {category}
          </Checkbox.Content>
        </Checkbox>
      ))}
    </CheckboxGroup>
  );
}
