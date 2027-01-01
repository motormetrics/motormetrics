import { Skeleton, Typography } from "@heroui/react";
import { ElectricFleet } from "@web/app/(main)/(dashboard)/cars/annual/components/electric-fleet";
import {
  buildPopulationSeries,
  CARS,
} from "@web/app/(main)/(dashboard)/cars/annual/population-series";
import { AdoptionByMonth } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/adoption-by-month";
import { AdoptionByYear } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/adoption-by-year";
import { ChargingSummary } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/charging-summary";
import {
  ElectrifiedMix,
  MixCaption,
} from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/electrified-total";
import {
  FuelTypeFilter,
  TrendRangeFilter,
} from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/ev-filters";
import {
  EvHero,
  EvLead,
  SelectedMonth,
} from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/ev-head";
import {
  EvLeaderboard,
  loadEvMakes,
} from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/ev-leaderboard";
import {
  loadEvSelection,
  loadShareHistory,
  type SelectionProps,
} from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/ev-report";
import { summariseLeaderboard } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/ev-series";
import {
  chargingCaption,
  makesCaption,
  shareCaption,
} from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/ev-summary";
import { buildElectricVehiclesFaqs } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/faq-data";
import { RegistrationTrend } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/registration-trend";
import {
  VES_BANDS,
  VesBands,
} from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/ves-bands";
import {
  CHARGING_POINT_TARGET_2030,
  FIRST_ELECTRIC_MONTH,
} from "@web/app/(main)/(dashboard)/cars/electric-vehicles/constants";
import { SectionErrorBoundary } from "@web/components/error-boundary";
import { MonthSelect } from "@web/components/shared/month-select";
import {
  Hairline,
  OverviewPage,
  SectionHead,
  SourceNote,
} from "@web/components/shared/overview";
import { PageFaq } from "@web/components/shared/page-faq";
import { FilterGroup } from "@web/components/shared/page-filters";
import { PageHead } from "@web/components/shared/page-head";
import {
  PageBody,
  RelatedLinks,
  ScopeControl,
} from "@web/components/shared/page-layout";
import { StructuredData } from "@web/components/structured-data";
import { SITE_TITLE, SITE_URL } from "@web/config";
import {
  generateBreadcrumbSchema,
  generateFAQPageSchema,
} from "@web/lib/metadata";
import { baseOpenGraph, baseTwitter } from "@web/lib/metadata/social";
import { getCarsLatestMonth } from "@web/queries/cars/latest-month";
import { getEvChargingNetworkSummary } from "@web/queries/ev-charging";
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

/**
 * The questions and their FAQPage schema. Quotes the latest month's year to
 * date whatever month is selected, so it reads no search params.
 */
async function ElectricVehiclesFaq() {
  const month = await getCarsLatestMonth();
  const faqs = buildElectricVehiclesFaqs(
    month
      ? summariseLeaderboard(
          await loadEvMakes({ latestMonth: month, month }),
          month,
        )
      : undefined,
  );

  return (
    <>
      <StructuredData
        data={{
          "@context": "https://schema.org",
          ...generateFAQPageSchema([{ items: faqs }]),
        }}
      />
      <PageFaq faqs={faqs} />
    </>
  );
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

async function MakesCaption({ selection }: SelectionProps) {
  const { latestMonth, month } = await selection;

  return makesCaption(await loadEvMakes({ latestMonth, month }), month);
}

/** Covers every month on record, so it is part of the static shell. */
async function ShareCaption() {
  const history = await loadShareHistory();

  return history ? shareCaption(history.months) : null;
}

/** "July 2022 to November 2026". */
async function SharePeriod() {
  const history = await loadShareHistory();
  const first = history?.months.at(0);
  const last = history?.months.at(-1);

  return first && last
    ? `${formatMonthLabel(first.month)} to ${formatMonthLabel(last.month)}`
    : null;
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
      <ElectricFleet entity={cars} linked={false} years={data.years} />
      <Typography.Paragraph className="max-w-prose tabular-nums">
        Counting every vehicle type, {electric.toLocaleString("en-SG")} electric
        vehicles were on the road at the end of {data.years.at(-1)}.
      </Typography.Paragraph>
    </div>
  );
}

/** Reads only cached network data, so it is part of the static shell. */
async function ChargingCaption() {
  const network = await getEvChargingNetworkSummary();

  return chargingCaption(
    network.connectors,
    CHARGING_POINT_TARGET_2030,
    `${VES_BANDS[0][2026]} in 2026 and ${VES_BANDS[0][2027]} in 2027`,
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
          {/* The boundary sits outside the paragraph: the skeleton is a div,
              which a paragraph cannot hold. */}
          <Suspense fallback={<Skeleton className="h-12 w-full" />}>
            <Typography.Paragraph className="max-w-prose tabular-nums">
              <EvLead selection={selection} />
            </Typography.Paragraph>
          </Suspense>
          <Typography.Paragraph color="muted" size="sm">
            New car registrations. Electric means battery-electric cars only.
            Source: LTA via DataMall.
          </Typography.Paragraph>
        </section>

        <Hairline />

        <section className="flex scroll-mt-4 flex-col gap-4" id="ev-share">
          <SectionHead
            caption={<ShareCaption />}
            eyebrow={
              <>
                Figure 1 · <SharePeriod />
              </>
            }
            title="Electric share of new cars by month and year"
          />
          <SectionErrorBoundary title="Electric share by month unavailable">
            <AdoptionByMonth selection={selection} />
          </SectionErrorBoundary>
          <SectionErrorBoundary title="Electric share by year unavailable">
            <AdoptionByYear />
          </SectionErrorBoundary>
          <SourceNote>
            Source: LTA via DataMall · Electric cars as a share of new cars.
            LTA&apos;s monthly data lists Electric as its own fuel type from
            July 2022, so the share starts there. Y-axis starts at zero. Select
            a month to move the page to it.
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
                <MixCaption selection={selection} />
              </Suspense>
            }
            eyebrow={
              <>
                Figure 3 ·{" "}
                <Suspense fallback=" ">
                  <SelectedMonth selection={selection} />
                </Suspense>
              </>
            }
            title="New cars by fuel type"
          />
          <SectionErrorBoundary title="Fuel type split unavailable">
            <Suspense fallback={<Skeleton className="h-40 w-full" />}>
              <ElectrifiedMix selection={selection} />
            </Suspense>
          </SectionErrorBoundary>
          <SourceNote>
            Source: LTA via DataMall · Shares are of the month&apos;s new cars.
            Fuel types are LTA&apos;s, with each diesel version grouped with its
            petrol one.
          </SourceNote>
        </section>

        <Hairline />

        <section className="flex scroll-mt-4 flex-col gap-4" id="ev-makes">
          <SectionHead
            caption={
              <Suspense fallback=" ">
                <MakesCaption selection={selection} />
              </Suspense>
            }
            eyebrow={
              <>
                Figure 4 · January to{" "}
                <Suspense fallback=" ">
                  <SelectedMonth selection={selection} />
                </Suspense>
              </>
            }
            link={{ href: "/cars/makes", label: "All makes" }}
            title="Leading electric makes"
          />
          <SectionErrorBoundary title="Leading electric makes unavailable">
            <EvLeaderboard selection={selection} />
          </SectionErrorBoundary>
          <SourceNote>
            Source: LTA via DataMall · Year to date, from January to the
            selected month. The six makes with the most new electric cars.
          </SourceNote>
        </section>

        <Hairline />

        <div className="scroll-mt-4" id="ev-road">
          <SectionErrorBoundary title="Electric cars on the road unavailable">
            <ElectricCarsOnTheRoad />
          </SectionErrorBoundary>
        </div>
      </PageBody>

      {/* The remaining sections run the full width, below the sidebar. */}
      <PageBody>
        <Hairline />

        <section className="flex scroll-mt-4 flex-col gap-6" id="ev-charging">
          <SectionHead
            caption={<ChargingCaption />}
            eyebrow="Figure 5 · Infrastructure and incentives"
            title="Charging network and VES bands"
          />
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-2 lg:gap-16">
            <SectionErrorBoundary title="Charging network unavailable">
              <ChargingSummary />
            </SectionErrorBoundary>
            <VesBands />
          </div>
          <SourceNote>Source: LTA; LTA DataMall EV Charging Points.</SourceNote>
        </section>

        <Hairline />

        <ElectricVehiclesFaq />
      </PageBody>

      <RelatedLinks
        links={[
          { href: "/cars", label: "New registrations" },
          { href: "/cars/makes", label: "Makes" },
          { href: "/cars/annual", label: "Vehicle population" },
        ]}
      />
    </OverviewPage>
  );
}
