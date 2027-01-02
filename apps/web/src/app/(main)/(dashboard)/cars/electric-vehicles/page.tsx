import { Skeleton, Typography } from "@heroui/react";
import { ElectricFleet } from "@web/app/(main)/(dashboard)/cars/annual/components/electric-fleet";
import {
  buildPopulationSeries,
  CARS,
} from "@web/app/(main)/(dashboard)/cars/annual/population-series";
import { AdoptionByMonth } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/adoption-by-month";
import { AdoptionByYear } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/adoption-by-year";
import { ElectrifiedMix } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/electrified-total";
import {
  FuelTypeFilter,
  TrendRangeFilter,
} from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/ev-filters";
import {
  EvHero,
  SelectedMonth,
} from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/ev-head";
import { EvLeaderboard } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/ev-leaderboard";
import {
  loadEvSelection,
  loadShareHistory,
  type SelectionProps,
} from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/ev-report";
import { RegistrationTrend } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/registration-trend";
import { VesBands } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/ves-bands";
import { FIRST_ELECTRIC_MONTH } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/constants";
import { SectionErrorBoundary } from "@web/components/error-boundary";
import { MonthSelect } from "@web/components/shared/month-select";
import {
  Hairline,
  OverviewPage,
  SectionHead,
  SourceNote,
} from "@web/components/shared/overview";
import { FilterGroup } from "@web/components/shared/page-filters";
import { PageHead } from "@web/components/shared/page-head";
import { PageBody, ScopeControl } from "@web/components/shared/page-layout";
import { StructuredData } from "@web/components/structured-data";
import { SITE_TITLE, SITE_URL } from "@web/config";
import { generateBreadcrumbSchema } from "@web/lib/metadata";
import { baseOpenGraph, baseTwitter } from "@web/lib/metadata/social";
import { getVehiclePopulationByCategoryAndFuelType } from "@web/queries/vehicle-population";
import { formatMonthLabel } from "@web/utils/dates/format-month";
import { fetchMonthsForCars } from "@web/utils/dates/months";
import type { Metadata } from "next";
import type { SearchParams } from "nuqs/server";
import { Suspense } from "react";
import type { WebPage, WithContext } from "schema-dts";

/**
 * Worded for what people search ("ev market share singapore"). The title
 * stays evergreen; the description quotes the latest month so the snippet
 * answers before the click.
 */
const title = "EV Market Share in Singapore";
const fallbackDescription =
  "Electric cars as a share of Singapore's new car registrations by month and year since July 2022, with the leading electric makes, from LTA.";

export async function generateMetadata(): Promise<Metadata> {
  const latest = (await loadShareHistory())?.months.at(-1);
  const description = latest
    ? `Electric cars were ${latest.share.toFixed(1)}% of Singapore's new cars in ${formatMonthLabel(latest.month)}. EV market share by month and year since July 2022, and the leading electric makes, from LTA.`
    : fallbackDescription;

  return {
    title,
    description,
    openGraph: {
      ...baseOpenGraph,
      title,
      description,
      url: `${SITE_URL}/cars/electric-vehicles`,
    },
    twitter: {
      ...baseTwitter,
      title,
      description,
    },
    alternates: {
      canonical: "/cars/electric-vehicles",
    },
  };
}

const structuredData: WithContext<WebPage> = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: title,
  description: fallbackDescription,
  url: `${SITE_URL}/cars/electric-vehicles`,
  publisher: {
    "@type": "Organization",
    name: SITE_TITLE,
    url: SITE_URL,
  },
};

interface PageProps {
  searchParams: Promise<SearchParams>;
}

async function MonthControl({ selection }: SelectionProps) {
  const [allMonths, { month, wasAdjusted }] = await Promise.all([
    fetchMonthsForCars(),
    selection,
  ]);
  const months = allMonths.filter((option) => option >= FIRST_ELECTRIC_MONTH);

  if (months.length === 0) {
    return null;
  }

  return (
    <MonthSelect
      fullWidth
      latestMonth={month}
      months={months}
      wasAdjusted={wasAdjusted}
    />
  );
}

/** "January to August 2026", the months the makes ranking counts. */
async function MakesPeriod({ selection }: SelectionProps) {
  const { month } = await selection;
  const label = formatMonthLabel(month);

  return month.endsWith("-01") ? label : `January to ${label}`;
}

/**
 * Electric cars on the road at each of the last few year ends. Reads only the
 * cached population query, so it is part of the static shell.
 */
async function ElectricCarsOnTheRoad() {
  const rows = await getVehiclePopulationByCategoryAndFuelType();
  const data = buildPopulationSeries(
    rows.map((row) => ({
      fuelType: row.fuelType,
      name: row.category,
      total: row.total,
      year: row.year,
    })),
  );
  const cars = data?.entities.find((entity) => entity.name === CARS);

  if (!data || !cars) {
    return null;
  }

  const electric = data.entities.reduce(
    (sum, entity) => sum + (entity.electric.at(-1) ?? 0),
    0,
  );

  return (
    <div className="flex flex-col gap-4">
      <ElectricFleet entity={cars} years={data.years} />
      <Typography.Paragraph className="max-w-prose tabular-nums">
        Counting every vehicle type, {electric.toLocaleString("en-SG")} electric
        vehicles were on the road at the end of {data.years.at(-1)}.
      </Typography.Paragraph>
    </div>
  );
}

export default function ElectricVehiclesPage({ searchParams }: PageProps) {
  // Started once, awaited only by the parts that show figures.
  const selection = loadEvSelection(searchParams);

  const filters = (
    <>
      <FilterGroup label="Fuel type">
        <Suspense fallback={<Skeleton className="h-36 w-full" />}>
          <FuelTypeFilter />
        </Suspense>
      </FilterGroup>
      <FilterGroup label="Trend range">
        <Suspense fallback={<Skeleton className="h-10 w-full" />}>
          <TrendRangeFilter />
        </Suspense>
      </FilterGroup>
    </>
  );

  return (
    <OverviewPage className="gap-8 max-md:gap-6">
      <StructuredData data={structuredData} />
      <StructuredData
        data={{
          "@context": "https://schema.org",
          ...generateBreadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Cars", path: "/cars" },
            { name: "Electric Vehicles", path: "/cars/electric-vehicles" },
          ]),
        }}
      />

      {/* The head carries the title, the month and Share. The month sets
          what the whole page reports on, so its select sits in the head; the
          fuel type and trend range narrow the trend, so they sit in the right
          sidebar, with a "Filters" button in the head where it does not fit. */}
      <PageHead
        alignToSidebar
        controls={
          <ScopeControl className="xl:flex-1" label="Month">
            <Suspense fallback={<Skeleton className="h-10 w-40" />}>
              <MonthControl selection={selection} />
            </Suspense>
          </ScopeControl>
        }
        filters={filters}
        sub={
          <Suspense fallback={<Skeleton className="h-5 w-32" />}>
            <SelectedMonth selection={selection} />
          </Suspense>
        }
        title="EV market share in Singapore"
      />

      <PageBody filters={filters}>
        <section className="flex flex-col gap-4">
          <SectionErrorBoundary title="Electric share unavailable">
            <EvHero selection={selection} />
          </SectionErrorBoundary>
          <SourceNote>Electric means battery-electric cars only.</SourceNote>
        </section>

        <Hairline />

        <section className="flex scroll-mt-4 flex-col gap-4" id="ev-share">
          <SectionHead title="Electric share of new cars by month and year" />
          <SectionErrorBoundary title="Electric share by month unavailable">
            <AdoptionByMonth selection={selection} />
          </SectionErrorBoundary>
          <SectionErrorBoundary title="Electric share by year unavailable">
            <AdoptionByYear />
          </SectionErrorBoundary>
          <SourceNote>
            LTA&apos;s monthly data lists Electric as its own fuel type from
            July 2022, so the share starts there.
          </SourceNote>
        </section>

        <Hairline />

        <SectionErrorBoundary title="Registration trend unavailable">
          <RegistrationTrend selection={selection} />
        </SectionErrorBoundary>

        <Hairline />

        <section className="flex scroll-mt-4 flex-col gap-4" id="ev-mix">
          <SectionHead
            caption={
              <Suspense fallback=" ">
                <SelectedMonth selection={selection} />
              </Suspense>
            }
            title="New cars by fuel type"
          />
          <SectionErrorBoundary title="Fuel type split unavailable">
            <Suspense fallback={<Skeleton className="h-40 w-full" />}>
              <ElectrifiedMix selection={selection} />
            </Suspense>
          </SectionErrorBoundary>
        </section>

        <Hairline />

        <section className="flex scroll-mt-4 flex-col gap-4" id="ev-makes">
          <SectionHead
            caption={
              <Suspense fallback=" ">
                <MakesPeriod selection={selection} />
              </Suspense>
            }
            link={{ href: "/cars/makes", label: "All makes" }}
            title="Leading electric makes"
          />
          <SectionErrorBoundary title="Leading electric makes unavailable">
            <EvLeaderboard selection={selection} />
          </SectionErrorBoundary>
        </section>

        <Hairline />

        <div className="scroll-mt-4" id="ev-road">
          <SectionErrorBoundary title="Electric cars on the road unavailable">
            <ElectricCarsOnTheRoad />
          </SectionErrorBoundary>
        </div>

        <Hairline />

        <VesBands />

        <SourceNote>
          Source: LTA via DataMall; LTA for the VES bands.
        </SourceNote>
      </PageBody>
    </OverviewPage>
  );
}
