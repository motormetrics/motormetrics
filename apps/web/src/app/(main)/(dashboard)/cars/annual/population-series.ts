import { formatPercentage } from "@motormetrics/utils/format-percentage";

/** LTA's label for a battery-electric vehicle, used verbatim. */
const ELECTRIC = "Electric";

/** LTA's vehicle type for private cars — the class the page is fixed on. */
export const CARS = "Cars";

/** HeroUI Pro's chart tokens; ranks past this share the last one. */
const CHART_COLOURS = 5;

/** One fuel type of a class, in the latest year and the one before it. */
export interface PopulationFuelRow {
  /** LTA DataMall fuel label, verbatim — never re-grouped. */
  label: string;
  value: number;
  previous: number;
}

/** A row of the classes table: one vehicle type. */
export interface PopulationEntity {
  name: string;
  /** Population at each year of `years`, in the same order. */
  series: number[];
  /** Electric population at each year of `years`. */
  electric: number[];
  /** Fuel split in the latest year, largest first. */
  fuel: PopulationFuelRow[];
}

export interface PopulationSeries {
  /** Every year on record, ascending. */
  years: string[];
  /** The latest year — the one every headline figure is reported at. */
  year: string;
  /** The year the change column measures against, if the data reaches it. */
  previousYear: string | null;
  /** One per vehicle type, largest first. */
  entities: PopulationEntity[];
}

/** A population row as the annual dataset publishes it. */
export interface PopulationRow {
  year: string;
  /** LTA's vehicle type, e.g. "Cars", "Motorcycles". */
  name: string;
  fuelType: string;
  total: number;
}

interface EntityDraft {
  electric: number[];
  fuel: Map<string, PopulationFuelRow>;
  series: number[];
}

function draft(length: number): EntityDraft {
  return {
    electric: Array.from({ length }, () => 0),
    fuel: new Map(),
    series: Array.from({ length }, () => 0),
  };
}

function fuelRow(draftEntity: EntityDraft, label: string): PopulationFuelRow {
  const existing = draftEntity.fuel.get(label);
  if (existing) {
    return existing;
  }
  const row: PopulationFuelRow = { label, previous: 0, value: 0 };
  draftEntity.fuel.set(label, row);
  return row;
}

function finalise(name: string, entity: EntityDraft): PopulationEntity {
  return {
    electric: entity.electric,
    fuel: [...entity.fuel.values()]
      .filter((row) => row.value > 0 || row.previous > 0)
      .sort((first, second) => second.value - first.value),
    name,
    series: entity.series,
  };
}

/**
 * Pivots the flat annual rows into everything the page draws: a yearly series
 * per vehicle type for the sparkline and the column chart, a fuel split for
 * the ring, and the latest year's totals for the classes table.
 *
 * Returns `null` when the dataset is empty, which the page renders as its
 * empty state.
 */
export function buildPopulationSeries(
  rows: PopulationRow[],
): PopulationSeries | null {
  const years = [...new Set(rows.map((row) => row.year))].sort();
  if (years.length === 0) {
    return null;
  }

  const year = years[years.length - 1];
  const previousYear = years[years.length - 2] ?? null;
  const columnOf = new Map(years.map((value, index) => [value, index]));

  const drafts = new Map<string, EntityDraft>();

  for (const row of rows) {
    let entity = drafts.get(row.name);
    if (!entity) {
      entity = draft(years.length);
      drafts.set(row.name, entity);
    }

    const column = columnOf.get(row.year);
    if (column !== undefined) {
      entity.series[column] += row.total;
      if (row.fuelType === ELECTRIC) {
        entity.electric[column] += row.total;
      }
    }

    if (row.year === year) {
      fuelRow(entity, row.fuelType).value += row.total;
    } else if (row.year === previousYear) {
      fuelRow(entity, row.fuelType).previous += row.total;
    }
  }

  const entities = [...drafts.entries()]
    .map(([name, entity]) => finalise(name, entity))
    // A type that has left the road entirely is dropped rather than listed as
    // a row of zeros.
    .filter((entity) => (entity.series.at(-1) ?? 0) > 0)
    .sort(
      (first, second) =>
        (second.series.at(-1) ?? 0) - (first.series.at(-1) ?? 0),
    );

  return { entities, previousYear, year, years };
}

/** Signed change of the last year against the one before it, as a ratio. */
export function changeRatio(series: number[]): number | null {
  const current = series.at(-1);
  const previous = series.at(-2);
  if (current === undefined || previous === undefined || previous === 0) {
    return null;
  }
  return (current - previous) / previous;
}

/** One vehicle class as the table ranks it at the latest year end. */
export interface ClassRank {
  /** Change on the previous year as a ratio; null without a prior year. */
  change: number | null;
  /** Chart token, assigned by size so it survives a re-sort. */
  colour: string;
  name: string;
  population: number;
  /** Share of every class summed, 0–100. */
  share: number;
}

/**
 * Ranks the classes for the table: colour by size, share of the whole fleet
 * and the movement on the year before. Expects `entities` largest first, as
 * `buildPopulationSeries` returns them.
 */
export function rankClasses(entities: PopulationEntity[]): ClassRank[] {
  const populations = entities.map((entity) => entity.series.at(-1) ?? 0);
  const total = populations.reduce((sum, value) => sum + value, 0) || 1;

  return entities.map((entity, index) => ({
    change: changeRatio(entity.series),
    colour: `var(--chart-${Math.min(CHART_COLOURS, index + 1)})`,
    name: entity.name,
    population: populations[index],
    share: (populations[index] / total) * 100,
  }));
}

export type ClassSortKey = "change" | "name" | "population";
/** The direction words of a react-aria `SortDescriptor`. */
export type SortDirection = "ascending" | "descending";

/**
 * Orders two ranked classes on one column, ascending. Shaped as a per-column
 * comparator so a data grid can take it as the column's sort function.
 */
export function compareClasses(
  first: ClassRank,
  second: ClassRank,
  key: ClassSortKey,
): number {
  if (key === "name") {
    return first.name.localeCompare(second.name, "en-SG");
  }
  if (key === "change") {
    // A class with no prior year sorts as the lowest value rather than
    // pretending to be a 0% change.
    const left = first.change ?? Number.NEGATIVE_INFINITY;
    const right = second.change ?? Number.NEGATIVE_INFINITY;
    if (left === right) {
      return 0;
    }
    return left < right ? -1 : 1;
  }
  return first.population - second.population;
}

/** Sorts a copy of the ranked classes on one column. */
export function sortClasses(
  rows: ClassRank[],
  key: ClassSortKey,
  direction: SortDirection,
): ClassRank[] {
  const sign = direction === "ascending" ? 1 : -1;

  return [...rows].sort(
    (first, second) => sign * compareClasses(first, second, key),
  );
}

/**
 * The trend chart's text equivalent, e.g. "Cars on the road rose 39.7% from
 * 472,308 in 2006 to 659,889 in 2025, despite a fall from 621,345 in 2013 to
 * 601,257 in 2016." The fall named is the longest run of yearly falls.
 */
export function describePopulationTrend(
  entity: PopulationEntity,
  years: string[],
): string | undefined {
  const { series } = entity;
  const first = series[0];
  const last = series.at(-1);
  if (series.length < 2 || !first || last === undefined) {
    return undefined;
  }

  let run = { from: 0, to: 0 };
  let start = 0;
  for (let index = 1; index < series.length; index++) {
    if (series[index] >= series[index - 1]) {
      start = index;
    } else if (index - start > run.to - run.from) {
      run = { from: start, to: index };
    }
  }

  const ratio = (last - first) / first;
  const fall =
    run.to > run.from
      ? `, despite a fall from ${series[run.from].toLocaleString("en-SG")} in ${years[run.from]} to ${series[run.to].toLocaleString("en-SG")} in ${years[run.to]}`
      : "";

  return `${entity.name} on the road ${ratio < 0 ? "fell" : "rose"} ${formatPercentage(Math.abs(ratio * 100))} from ${first.toLocaleString("en-SG")} in ${years[0]} to ${last.toLocaleString("en-SG")} in ${years.at(-1)}${fall}.`;
}
