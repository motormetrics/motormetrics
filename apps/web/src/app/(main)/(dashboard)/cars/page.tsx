import { Skeleton } from "@heroui/react";
import { CarsMonthPicker } from "@web/app/(main)/(dashboard)/cars/components/cars-month-picker";
import { DimensionPanel } from "@web/app/(main)/(dashboard)/cars/components/dimension-panel";
import { RangeTabs } from "@web/app/(main)/(dashboard)/cars/components/filters";
import {
  describeMakesThisYear,
  loadMakesThisYear,
} from "@web/app/(main)/(dashboard)/cars/components/makes-this-year";
import {
  FuelTable,
  TrendChart,
  TrendPeriod,
  TrendTitle,
  VehicleTypePeriod,
  VehicleTypes,
} from "@web/app/(main)/(dashboard)/cars/components/registrations-report";
import {
  ReportFuelSelect,
  ReportHero,
  ReportMonth,
  type ReportProps,
} from "@web/app/(main)/(dashboard)/cars/components/report-head";
import { SectionErrorBoundary } from "@web/components/error-boundary";
import {
  Hairline,
  OverviewPage,
  SectionHead,
  SourceNote,
} from "@web/components/shared/overview";
import { FilterGroup } from "@web/components/shared/page-filters";
import { PageHead } from "@web/components/shared/page-head";
import { PageBody, ScopeControl } from "@web/components/shared/page-layout";
import { SITE_URL } from "@web/config";
import { baseOpenGraph, baseTwitter } from "@web/lib/metadata/social";
import type { Metadata } from "next";
import { type ReactNode, Suspense } from "react";

const fallbackTitle = "Singapore New Car Registrations by Make";
const fallbackDescription =
  "New car registrations in Singapore by make, fuel type and vehicle type, updated monthly from LTA data.";

/**
 * Worded for what people search ("car registration by make", "new car
 * registration 2026"). The year and figures follow the latest month on record,
 * so the snippet stays current without an edit each January.
 */
export async function generateMetadata(): Promise<Metadata> {
  const makesThisYear = await loadMakesThisYear();
  const title = makesThisYear
    ? `${fallbackTitle} ${makesThisYear.month.slice(0, 4)}`
    : fallbackTitle;
  const description = makesThisYear
    ? describeMakesThisYear(makesThisYear)
    : fallbackDescription;

  return {
    title,
    description,
    openGraph: {
      ...baseOpenGraph,
      title,
      description,
      url: `${SITE_URL}/cars`,
    },
    twitter: {
      ...baseTwitter,
      title,
      description,
    },
    alternates: {
      canonical: "/cars",
    },
  };
}

const SECTION = "flex scroll-mt-4 flex-col gap-4";

/** A line of text that follows the search params, held open by a space. */
function Slot({ children }: { children: ReactNode }) {
  return <Suspense fallback={" "}>{children}</Suspense>;
}

export default function CarsPage({ searchParams }: ReportProps) {
  const props: ReportProps = { searchParams };

  const filters = (
    <>
      <FilterGroup label="Fuel type">
        <Suspense fallback={<Skeleton className="h-10 w-full" />}>
          <ReportFuelSelect />
        </Suspense>
      </FilterGroup>
      <FilterGroup label="Trend range">
        <Suspense fallback={<Skeleton className="h-10 w-full" />}>
          <RangeTabs />
        </Suspense>
      </FilterGroup>
    </>
  );

  return (
    <OverviewPage className="gap-8 max-md:gap-6">
      {/* The head carries the title, the month and Share. The month sets what
          the whole page reports on, so its select sits in the head; the fuel
          type and trend range narrow the page, so they sit in the right
          sidebar, with a "Filters" button in the head where the sidebar does
          not fit. */}
      <PageHead
        alignToSidebar
        controls={
          <ScopeControl className="xl:flex-1" label="Month">
            <Suspense fallback={<Skeleton className="h-10 w-40" />}>
              <CarsMonthPicker searchParams={searchParams} />
            </Suspense>
          </ScopeControl>
        }
        filters={filters}
        sub={
          <Suspense fallback={<Skeleton className="h-5 w-32" />}>
            <ReportMonth {...props} />
          </Suspense>
        }
        title="New car registrations"
      />

      <PageBody filters={filters}>
        <SectionErrorBoundary title="Registration summary unavailable">
          <Suspense fallback={<Skeleton className="h-28 w-full max-w-xl" />}>
            <ReportHero {...props} />
          </Suspense>
        </SectionErrorBoundary>

        <Hairline />

        <section className={SECTION} id="cars-trend">
          <SectionHead
            caption={
              <Slot>
                <TrendPeriod {...props} />
              </Slot>
            }
            title={
              <Suspense fallback="New cars by month">
                <TrendTitle {...props} />
              </Suspense>
            }
          />
          <SectionErrorBoundary title="Registration trend unavailable">
            <Suspense fallback={<Skeleton className="h-72 w-full" />}>
              <TrendChart {...props} />
            </Suspense>
          </SectionErrorBoundary>
        </section>

        <Hairline />

        <section className={SECTION} id="cars-fuel">
          <SectionHead
            caption={
              <Slot>
                <ReportMonth {...props} />
              </Slot>
            }
            title="By fuel type"
          />
          <SectionErrorBoundary title="Fuel types unavailable">
            <Suspense fallback={<Skeleton className="h-64 w-full" />}>
              <FuelTable {...props} />
            </Suspense>
          </SectionErrorBoundary>
        </section>

        <Hairline />

        <section className={SECTION} id="cars-type">
          <SectionHead
            caption={
              <Slot>
                <VehicleTypePeriod {...props} />
              </Slot>
            }
            title="By vehicle type"
          />
          <SectionErrorBoundary title="Vehicle types unavailable">
            <Suspense fallback={<Skeleton className="h-72 w-full" />}>
              <VehicleTypes {...props} />
            </Suspense>
          </SectionErrorBoundary>
        </section>

        <Hairline />

        {/* The searchable, sortable breakdown for the year to date. Its
            heading lives inside the client table, beside the switch between
            makes, vehicle types and fuel types. */}
        <section className="scroll-mt-4" id="cars-break">
          <SectionErrorBoundary title="Registration breakdown unavailable">
            <Suspense fallback={<Skeleton className="h-160 w-full" />}>
              <DimensionPanel searchParams={searchParams} />
            </Suspense>
          </SectionErrorBoundary>
        </section>

        <SourceNote>Source: LTA via DataMall.</SourceNote>
      </PageBody>
    </OverviewPage>
  );
}
