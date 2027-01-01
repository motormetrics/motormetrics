import { COE_CATEGORIES } from "@web/app/(main)/(dashboard)/coe/components/coe-exercise-utils";
import type { COECategory } from "@web/types";

/**
 * Shared by the column header and every row, so the columns line up. Pulled
 * out by its own padding, so the text lines up with the section's heading.
 *
 * The lists fold by their own width (`ShowMoreRows` is the container), not the
 * screen's: beside the site's menu, a tablet leaves them little more room than
 * a phone.
 */
export const EXERCISE_ROW =
  "-mx-4 flex items-center gap-4 px-4 py-2 max-md:-mx-2 max-md:px-2";
export const EXERCISE_CELL =
  "flex w-28 shrink-0 flex-col items-end gap-px @max-3xl:w-24 @max-2xl:w-16";
/** The yearly list's narrow fold: a narrow year, the cells sharing the rest. */
export const YEAR_LABEL = "@max-2xl:w-10 @max-2xl:flex-none";
export const YEAR_CELL = "@max-2xl:w-auto @max-2xl:min-w-0 @max-2xl:flex-1";
/** Categories C and D are dropped where the list is narrow, leaving the car categories. */
export const PHONE_HIDDEN: COECategory[] = ["Category C", "Category D"];

/** The most category columns a phone has room for. */
const PHONE_COLUMNS = 3;

/**
 * The columns to drop on phones: Categories C and D, unless the reader has
 * chosen one of them among few enough categories to fit.
 */
export const hiddenOnPhonesFor = (selected: string[]): COECategory[] =>
  selected.length <= PHONE_COLUMNS &&
  PHONE_HIDDEN.some((category) => selected.includes(category))
    ? COE_CATEGORIES.filter((category) => !selected.includes(category))
    : PHONE_HIDDEN;
