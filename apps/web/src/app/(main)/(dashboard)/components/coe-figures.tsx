import { Table } from "@heroui/react";
import { formatCurrency } from "@motormetrics/utils/format-currency";
import {
  CATEGORY_DESCRIPTIONS,
  COE_CATEGORIES,
  changeRatio,
  formatExercise,
  formatExerciseTick,
  premiumAxisTicks,
  toCategoryKey,
} from "@web/app/(main)/(dashboard)/coe/components/coe-exercise-utils";
import { coeOverviewSearchParams } from "@web/app/(main)/(dashboard)/coe/components/search-params";
import {
  type CategoryMove,
  coeCaption,
  exerciseName,
  signed,
} from "@web/app/(main)/(dashboard)/components/market-copy";
import { PremiumTrendChart } from "@web/app/(main)/(dashboard)/components/premium-trend-chart";
import { LegendItem } from "@web/components/shared/legend-item";
import { SectionHead, SourceNote } from "@web/components/shared/overview";
import { RangeBar } from "@web/components/shared/range-bar";
import { getCategoryExercises, getPqpRates } from "@web/queries/coe";
import {
  formatMonthLabel,
  formatMonthName,
} from "@web/utils/dates/format-month";
import Link from "next/link";
import { createSerializer } from "nuqs/server";

/** A year of exercises: two a month. */
const EXERCISES = 24;

/** LTA publishes a PQP for these; Category E has none. */
const PQP_CATEGORIES = [
  "Category A",
  "Category B",
  "Category C",
  "Category D",
] as const;

const serializeCoe = createSerializer(coeOverviewSearchParams);

/** The muted period that follows a section title. */
const PERIOD = "font-normal text-muted";

/**
 * Every category's latest premium, its change on the last exercise and where
 * it sits between the low and the high of the last 24 exercises. Each cell
 * opens that category on the COE page.
 */
export async function CoePremiumsFigure() {
  const series = await Promise.all(
    COE_CATEGORIES.map((category) => getCategoryExercises(category)),
  );

  const tiles = COE_CATEGORIES.flatMap((category, index) => {
    const window = series[index].slice(-EXERCISES);
    const latest = window.at(-1);
    if (!latest) {
      return [];
    }
    const premiums = window.map((exercise) => exercise.premium);
    return [
      {
        category,
        change: changeRatio(latest.premium, window.at(-2)?.premium) * 100,
        count: window.length,
        high: Math.max(...premiums),
        key: toCategoryKey(category),
        low: Math.min(...premiums),
        premium: latest.premium,
        start: window[0],
        latest,
      },
    ];
  });

  if (tiles.length === 0) {
    return null;
  }

  const moves: CategoryMove[] = tiles.map((tile) => ({
    change: tile.change,
    isHigh: tile.premium >= tile.high,
    isLow: tile.premium <= tile.low,
    key: tile.key,
    premium: tile.premium,
  }));
  const first = tiles[0];

  return (
    <section
      aria-labelledby="coe-premiums-heading"
      className="@container flex scroll-mt-24 flex-col gap-6"
      id="coe-premiums"
    >
      <SectionHead
        caption={coeCaption(moves, EXERCISES)}
        link={{ href: "/coe", label: "COE bidding results" }}
        title={
          <span id="coe-premiums-heading">
            COE premiums{" "}
            <span className={PERIOD}>{exerciseName(first.latest)}</span>
          </span>
        }
      />
      <ul className="grid @3xl:grid-cols-3 @md:grid-cols-2 grid-cols-1 @md:gap-x-6 @md:gap-y-8 @max-md:divide-y @max-md:divide-separator">
        {tiles.map((tile) => (
          <li key={tile.key}>
            <Link
              aria-label={`Category ${tile.key}, ${formatCurrency(tile.premium)}, open COE bidding results`}
              className="flex h-full @md:flex-col @md:justify-start justify-between gap-4 @max-md:py-4 text-foreground no-underline"
              href={serializeCoe("/coe", { category: tile.key })}
            >
              <span className="flex min-w-0 flex-col gap-1">
                <span className="font-semibold text-sm">
                  Category {tile.key}
                </span>
                <span className="text-muted text-xs">
                  {CATEGORY_DESCRIPTIONS[tile.category]}
                </span>
              </span>
              <span className="@md:mt-auto flex shrink-0 flex-col gap-1 @max-md:text-right">
                <span className="font-bold text-2xl tabular-nums tracking-tight">
                  {formatCurrency(tile.premium)}
                </span>
                <span className="text-sm tabular-nums">
                  {signed(tile.change)}
                  <span className="@max-md:hidden"> on the last exercise</span>
                </span>
                <RangeBar
                  ariaLabel={`Against the last ${tile.count} exercises: low ${formatCurrency(tile.low)}, high ${formatCurrency(tile.high)}`}
                  className="@max-md:hidden"
                  high={tile.high}
                  highLabel={formatCurrency(tile.high)}
                  low={tile.low}
                  lowLabel={formatCurrency(tile.low)}
                  value={tile.premium}
                  where={null}
                />
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <SourceNote>
        Source: LTA via DataMall · Quota premium at the close of the latest
        exercise. Each bar runs from the low to the high of the last {EXERCISES}{" "}
        exercises, {formatMonthLabel(first.start.month)} to{" "}
        {formatMonthLabel(first.latest.month)}. Select a category to open its
        results.
      </SourceNote>
    </section>
  );
}

/**
 * What renewing a COE costs this month, for ten years and for five, in every
 * category LTA publishes a PQP for. It follows the premiums because /coe/pqp
 * is the site's top page by search impressions.
 */
export async function RenewalFigure() {
  const rates = await getPqpRates();
  const [month, previousMonth] = Object.keys(rates).sort().reverse();
  if (!month) {
    return null;
  }

  const rows = PQP_CATEGORIES.flatMap((category) => {
    const rate = rates[month]?.[category];
    if (rate === undefined) {
      return [];
    }
    const before = previousMonth ? rates[previousMonth]?.[category] : undefined;
    return [
      {
        category,
        change:
          before === undefined ? "—" : signed(changeRatio(rate, before) * 100),
        // LTA charges half the PQP, rounded up, for a 5-year renewal.
        fiveYear: Math.ceil(rate / 2),
        rate,
      },
    ];
  });

  if (rows.length === 0) {
    return null;
  }

  return (
    <section
      aria-labelledby="renewal-heading"
      className="flex scroll-mt-24 flex-col gap-6"
      id="renewal"
    >
      <SectionHead
        caption="What renewing costs, for 10 years or 5."
        link={{ href: "/coe/pqp", label: "PQP rates" }}
        title={
          <span id="renewal-heading">
            Renewing a COE{" "}
            <span className={PERIOD}>PQP, {formatMonthLabel(month)}</span>
          </span>
        }
      />
      <Table variant="secondary">
        <Table.ScrollContainer>
          <Table.Content
            aria-label={`Cost of renewing a COE, ${formatMonthLabel(month)}`}
            className="tabular-nums"
          >
            <Table.Header>
              <Table.Column className="max-md:px-2" isRowHeader>
                Category
              </Table.Column>
              <Table.Column className="text-right max-md:px-2">
                10 years
              </Table.Column>
              <Table.Column className="text-right max-md:px-2">
                5 years
              </Table.Column>
              <Table.Column className="text-right max-md:px-2">
                {previousMonth
                  ? `vs ${formatMonthName(previousMonth)}`
                  : "Change"}
              </Table.Column>
            </Table.Header>
            <Table.Body>
              {rows.map((row) => (
                <Table.Row id={row.category} key={row.category}>
                  <Table.Cell className="max-md:px-2">
                    <span className="font-semibold">{row.category}</span>
                    <span className="block text-muted text-xs max-md:hidden">
                      {CATEGORY_DESCRIPTIONS[row.category]}
                    </span>
                  </Table.Cell>
                  <Table.Cell className="text-right font-semibold max-md:px-2">
                    {formatCurrency(row.rate)}
                  </Table.Cell>
                  <Table.Cell className="text-right max-md:px-2">
                    {formatCurrency(row.fiveYear)}
                  </Table.Cell>
                  <Table.Cell className="text-right max-md:px-2">
                    {row.change}
                  </Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table.Content>
        </Table.ScrollContainer>
      </Table>
      <SourceNote>
        Source: LTA. A 5-year renewal costs half the PQP. LTA publishes no PQP
        for Category E.
      </SourceNote>
    </section>
  );
}

/** Category A and B closing premiums over the last 24 exercises, as two lines. */
export async function CarCategoriesTrendFigure() {
  const [categoryA, categoryB] = await Promise.all([
    getCategoryExercises("Category A"),
    getCategoryExercises("Category B"),
  ]);
  const window = categoryA.slice(-EXERCISES);
  if (window.length < 2) {
    return null;
  }

  const premiumB = new Map(
    categoryB.map((exercise) => [
      `${exercise.month}:${exercise.biddingNo}`,
      exercise.premium,
    ]),
  );
  const data = window.map((exercise) => ({
    label: formatExerciseTick(exercise),
    premium: exercise.premium,
    second: premiumB.get(`${exercise.month}:${exercise.biddingNo}`),
    title: formatExercise(exercise),
  }));
  const first = window[0];
  const latest = window[window.length - 1];

  return (
    <section
      aria-labelledby="car-categories-trend-heading"
      className="flex scroll-mt-24 flex-col gap-6"
      id="car-categories-trend"
    >
      <SectionHead
        title={
          <span id="car-categories-trend-heading">
            Category A and B{" "}
            <span className={PERIOD}>last {window.length} exercises</span>
          </span>
        }
      />
      <div className="flex flex-wrap gap-x-4 gap-y-2">
        <LegendItem className="bg-chart-1" label="Category A premium" />
        <LegendItem className="bg-chart-4" label="Category B premium" />
      </div>
      <PremiumTrendChart
        ariaLabel={`Category A and Category B premiums, ${exerciseName(first)} to ${exerciseName(latest)}`}
        data={data}
        name="Category A premium"
        secondName="Category B premium"
        ticks={premiumAxisTicks(
          data.flatMap(({ premium, second }) =>
            second === undefined ? [premium] : [premium, second],
          ),
        )}
      />
      <SourceNote>
        Source: LTA via DataMall · Quota premium at the close of each exercise,{" "}
        {exerciseName(first)} to {exerciseName(latest)}. The axis spans the
        data, not zero.
      </SourceNote>
    </section>
  );
}
