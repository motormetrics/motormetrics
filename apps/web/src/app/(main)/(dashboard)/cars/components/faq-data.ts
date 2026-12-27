import { summariseMonth } from "@web/app/(main)/(dashboard)/components/overview-series";
import type { Faq } from "@web/components/shared/page-faq";
import {
  type DimensionStat,
  getDimensionStats,
} from "@web/queries/cars/dimension-stats";
import { getCarsLatestMonth } from "@web/queries/cars/latest-month";
import { getMonthlyRegistrationTotals } from "@web/queries/cars/monthly-registrations";
import { makeLabel } from "@web/remotion/race";
import { formatMonthName } from "@web/utils/dates/format-month";

/** As deep as the hero reads, so "the most since" can reach as far back. */
const HISTORY_LIMIT = 360;

/**
 * The latest month in a sentence, e.g. "September 2026: 4,340 new cars
 * registered, up 6.2% on August; 38,120 so far in 2026." Leads the FAQ answer
 * on the pages that report monthly registrations.
 */
export async function loadLatestRegistrationsSummary(): Promise<
  string | undefined
> {
  const totals = await getMonthlyRegistrationTotals(HISTORY_LIMIT);
  const latest = totals.at(-1);
  if (!latest) {
    return undefined;
  }

  const year = latest.month.slice(0, 4);
  const yearToDate = totals
    .filter((row) => row.month.startsWith(year))
    .reduce((total, row) => total + row.total, 0);

  return summariseMonth(
    totals,
    latest.month,
    "new cars registered",
    `${yearToDate.toLocaleString("en-SG")} so far in ${year}`,
  );
}

/** The year to date by make, largest first, up to the latest month on record. */
export interface MakesThisYear {
  month: string;
  makes: Pick<DimensionStat, "count" | "name" | "share">[];
}

export async function loadMakesThisYear(): Promise<MakesThisYear | undefined> {
  const month = await getCarsLatestMonth();
  if (!month) {
    return undefined;
  }

  const makes = await getDimensionStats("make", month);

  return makes.length > 0 ? { makes, month } : undefined;
}

const formatCount = (value: number) => value.toLocaleString("en-SG");

/**
 * The search snippet for the page: the leading make this year against the
 * whole market, e.g. "BYD leads Singapore's new car registrations in 2026,
 * with 12,297 of 49,717 to November."
 */
export function describeMakesThisYear({ makes, month }: MakesThisYear): string {
  const [leader] = makes;
  const total = makes.reduce((sum, make) => sum + make.count, 0);

  return `${makeLabel(leader.name)} leads Singapore's new car registrations in ${month.slice(0, 4)}, with ${formatCount(leader.count)} of ${formatCount(total)} to ${formatMonthName(month)}. See all ${makes.length} makes, fuel types and vehicle types, from LTA data.`;
}

/** "Which car make has the most new registrations …?", from the same rows. */
function buildLeadingMakeFaq({ makes, month }: MakesThisYear): Faq {
  const [leader, second, third] = makes;
  const year = month.slice(0, 4);
  const period = month.endsWith("-01")
    ? `in January ${year}`
    : `from January to ${formatMonthName(month)} ${year}`;
  const runnersUp =
    second && third
      ? ` ${makeLabel(second.name)} is second with ${formatCount(second.count)} and ${makeLabel(third.name)} third with ${formatCount(third.count)}.`
      : "";

  return {
    question: `Which car make has the most new registrations in Singapore in ${year}?`,
    answer: `${makeLabel(leader.name)}, with ${formatCount(leader.count)} new cars ${period}, or ${leader.share.toFixed(1)}% of the total.${runnersUp} Source: LTA.`,
  };
}

/**
 * Questions people search about Singapore car registrations, worded the way
 * they search them. Shared by the accordion and the FAQPage schema so the two
 * always match. The first answer leads with `summary`, the latest month in a
 * sentence built from the same data as the page, and the leading make is left
 * out when there are no figures for the year.
 */
export const buildCarsFaqs = (
  summary?: string,
  makesThisYear?: MakesThisYear,
): Faq[] => [
  {
    question: "How many new cars are registered in Singapore each month?",
    answer: `${summary ? `${summary} Source: LTA. ` : ""}The figures beside the trend chart give the number of new car registrations for the selected month, broken down below by fuel type, vehicle type and make, and the trend chart shows the months before. A car counts in the month it is registered.`,
  },
  ...(makesThisYear ? [buildLeadingMakeFaq(makesThisYear)] : []),
  {
    question:
      "What is the difference between new registrations and the vehicle population?",
    answer:
      "New registrations count the cars registered in a month. The vehicle population counts every vehicle on the road at 31 December, once a year, so its mix shifts far more slowly. The Cars on the road panel on this page gives the population.",
  },
  {
    question: "How are new car registrations counted?",
    answer:
      "A car counts in the month it is registered, under the fuel type and vehicle type LTA records against it. The figures are new registrations, not the vehicle population already on the road.",
  },
  {
    question: "Why do some months show higher car registrations?",
    answer:
      "Car registration patterns vary with COE price movements, new model launches, promotional periods by dealers, economic conditions and seasonal buying. Lower COE prices or attractive financing options typically lead to higher registrations.",
  },
  {
    question: "Can I compare car registrations between two months?",
    answer:
      "Yes. The Compare two months section on this page lets you pick two months and see how registrations moved between them, by fuel type and by vehicle type.",
  },
  {
    question: "Where does this car registration data come from?",
    answer:
      "From Singapore's Land Transport Authority (LTA), through LTA DataMall. Registration data is updated monthly, following LTA's official data releases.",
  },
];
