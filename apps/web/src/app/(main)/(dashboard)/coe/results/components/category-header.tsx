import { cn } from "@heroui/react";
import {
  COE_CATEGORIES,
  toCategoryKey,
} from "@web/app/(main)/(dashboard)/coe/components/coe-exercise-utils";
import {
  EXERCISE_CELL,
  EXERCISE_ROW,
  PHONE_HIDDEN,
  YEAR_CELL,
  YEAR_LABEL,
} from "@web/app/(main)/(dashboard)/coe/results/components/row-styles";
import type { COECategory } from "@web/types";

/** The column header for the category-by-column lists. */
export function CategoryHeader({
  hiddenOnPhones = PHONE_HIDDEN,
  isYear = false,
  label,
}: {
  hiddenOnPhones?: COECategory[];
  /** Folds like the yearly rows where it is narrow. */
  isYear?: boolean;
  label: string;
}) {
  return (
    <div
      className={cn(
        EXERCISE_ROW,
        "items-end border-border pt-0 font-semibold text-muted text-xs",
      )}
    >
      <span className={cn("min-w-0 flex-1", isYear && YEAR_LABEL)}>
        {label}
      </span>
      {COE_CATEGORIES.map((category) => (
        <span
          className={cn(
            EXERCISE_CELL,
            isYear && YEAR_CELL,
            hiddenOnPhones.includes(category) && "@max-2xl:hidden",
          )}
          key={category}
        >
          Cat {toCategoryKey(category)}
        </span>
      ))}
    </div>
  );
}
