import { Typography } from "@heroui/react";
import {
  loadMakeRows,
  type MakeRow,
  periodLabel,
} from "@web/app/(main)/(dashboard)/cars/makes/components/make-rows";
import { loadSearchParams } from "@web/app/(main)/(dashboard)/cars/makes/search-params";
import { getCarsLatestMonth } from "@web/queries/cars";
import { formatMonthLabel } from "@web/utils/dates/format-month";
import type { SearchParams } from "nuqs/server";

/** Below this many registrations a make counts as part of the long tail. */
const SMALL_MAKE = 100;

const formatCount = (value: number) => value.toLocaleString("en-SG");

/**
 * The lead under the title, e.g. "Toyota (11.7%) and Tesla (9.9%) followed
 * BYD from January to October 2026, and 33 of the 63 makes registered fewer
 * than 100 cars each."
 */
export function leadSentence(rows: readonly MakeRow[], period: string) {
  const [first, second, third] = rows;
  if (!first) {
    return null;
  }

  const small = rows.filter((row) => row.count < SMALL_MAKE).length;
  const tail = `${small} of the ${rows.length} makes registered fewer than ${SMALL_MAKE} cars each`;

  if (!second || !third) {
    return `${first.make} led from ${period}, and ${tail}.`;
  }

  return `${second.make} (${second.share.toFixed(1)}%) and ${third.make} (${third.share.toFixed(1)}%) followed ${first.make} from ${period}, and ${tail}.`;
}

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

/**
 * The year's summary sentence and its source line. Both describe the year to
 * date whatever period the list shows, so they read no search params and stay
 * in the static shell.
 */
export async function MakesLead() {
  const { latestMonth, rows } = await loadMakeRows("ytd", null);
  if (!latestMonth) {
    return null;
  }

  return (
    <>
      <Typography.Paragraph className="max-w-prose tabular-nums">
        {leadSentence(rows, periodLabel(latestMonth, "ytd"))}
      </Typography.Paragraph>
      <Typography.Paragraph color="muted" size="sm">
        Source: LTA via DataMall. Registrations to{" "}
        {formatMonthLabel(latestMonth)}.
      </Typography.Paragraph>
    </>
  );
}
