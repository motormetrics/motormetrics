import { Skeleton } from "@heroui/react";
import {
  formatExercise,
  groupByExercise,
} from "@web/app/(main)/(dashboard)/coe/components/coe-exercise-utils";
import { PeriodSelect } from "@web/app/(main)/(dashboard)/coe/results/components/period-select";
import { PremiumsByYear } from "@web/app/(main)/(dashboard)/coe/results/components/premiums-by-year";
import { ResultsByExercise } from "@web/app/(main)/(dashboard)/coe/results/components/results-by-exercise";
import {
  ResultsChartLegend,
  ResultsChartPanel,
} from "@web/app/(main)/(dashboard)/coe/results/components/results-chart-panel";
import { ResultsSpan } from "@web/app/(main)/(dashboard)/coe/results/components/results-headline";
import { SeriesFilter } from "@web/app/(main)/(dashboard)/coe/results/components/series-filter";
import { SectionErrorBoundary } from "@web/components/error-boundary";
import {
  Hairline,
  OverviewPage,
  SectionHead,
  SectionLink,
  SourceNote,
} from "@web/components/shared/overview";
import { FilterGroup } from "@web/components/shared/page-filters";
import { PageHead } from "@web/components/shared/page-head";
import { PageBody, ScopeControl } from "@web/components/shared/page-layout";
import { StructuredData } from "@web/components/structured-data";
import { SITE_TITLE, SITE_URL } from "@web/config";
import { generateBreadcrumbSchema } from "@web/lib/metadata";
import { baseOpenGraph, baseTwitter } from "@web/lib/metadata/social";
import { getCoeResults } from "@web/queries/coe";
import type { Metadata } from "next";
import type { SearchParams } from "nuqs/server";
import { Suspense } from "react";
import type { WebPage, WithContext } from "schema-dts";

interface PageProps {
  searchParams: Promise<SearchParams>;
}

const title = "COE Price History: 10-Year Charts and Results";
const description =
  "Singapore COE price history for Cat A to E over 10 years and back to January 2010: charts, yearly averages and highs, and every bidding result.";

export async function generateMetadata(): Promise<Metadata> {
  const latest = groupByExercise(await getCoeResults()).at(-1);

  // Naming the latest exercise keeps the snippet current with every result.
  const pageDescription = latest
    ? `Latest: ${formatExercise(latest)}. COE price history for Cat A to E over 10 years and back to 2010, with yearly averages and highs.`
    : description;

  return {
    title,
    description: pageDescription,
    openGraph: {
      ...baseOpenGraph,
      title,
      description: pageDescription,
      url: `${SITE_URL}/coe/results`,
    },
    twitter: {
      ...baseTwitter,
      title,
      description: pageDescription,
    },
    alternates: {
      canonical: "/coe/results",
    },
    authors: [{ name: SITE_TITLE, url: SITE_URL }],
    creator: SITE_TITLE,
    publisher: SITE_TITLE,
  };
}

const structuredData: WithContext<WebPage> = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: title,
  description,
  url: `${SITE_URL}/coe/results`,
  publisher: {
    "@type": "Organization",
    name: SITE_TITLE,
    url: SITE_URL,
  },
};

export default function COEResultsPage({ searchParams }: PageProps) {
  const filters = (
    <FilterGroup label="Categories">
      <Suspense fallback={<Skeleton className="h-40 w-full" />}>
        <SeriesFilter />
      </Suspense>
    </FilterGroup>
  );

  return (
    <OverviewPage className="gap-8 max-md:gap-6">
      <StructuredData data={structuredData} />
      <StructuredData
        data={{
          "@context": "https://schema.org",
          ...generateBreadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "COE", path: "/coe" },
            { name: "Results", path: "/coe/results" },
          ]),
        }}
      />

      {/* The head carries the title, the span of the data, the period and
          Share. The categories plotted narrow the page, so they sit in the
          right sidebar, with a "Filters" button in the head where the sidebar
          does not fit. */}
      <PageHead
        alignToSidebar
        controls={
          <ScopeControl className="xl:flex-1" label="Period">
            <Suspense fallback={<Skeleton className="h-10 w-40" />}>
              <PeriodSelect />
            </Suspense>
          </ScopeControl>
        }
        filters={filters}
        sub={<ResultsSpan />}
        title="COE price history"
      />

      <PageBody filters={filters}>
        {/* The plotted series and the period follow the URL, so only the
            legend and the chart wait; the title is in the shell. */}
        <section className="flex scroll-mt-4 flex-col gap-4" id="res-chart">
          <SectionHead title="Premium trend" />
          <Suspense fallback={<Skeleton className="h-4 w-64" />}>
            <ResultsChartLegend searchParams={searchParams} />
          </Suspense>
          <SectionErrorBoundary title="Premium chart unavailable">
            <Suspense fallback={<Skeleton className="h-80 w-full" />}>
              <ResultsChartPanel searchParams={searchParams} />
            </Suspense>
          </SectionErrorBoundary>
        </section>

        <Hairline />

        <section className="flex scroll-mt-4 flex-col gap-4" id="res-years">
          <SectionErrorBoundary title="Yearly COE prices unavailable">
            <PremiumsByYear />
          </SectionErrorBoundary>
        </section>
      </PageBody>

      {/* The exercises run the full width, below the sidebar. */}
      <PageBody>
        <Hairline />

        <section className="flex scroll-mt-4 flex-col gap-4" id="res-exercises">
          <SectionHead title="Closing premium per category" />
          <SectionErrorBoundary title="COE results unavailable">
            <Suspense fallback={<Skeleton className="h-96 w-full" />}>
              <ResultsByExercise searchParams={searchParams} />
            </Suspense>
          </SectionErrorBoundary>
        </section>

        <div className="flex flex-wrap items-center gap-4">
          <SourceNote>Source: LTA via DataMall.</SourceNote>
          <SectionLink href="/learn/coe">How COE bidding works</SectionLink>
        </div>
      </PageBody>
    </OverviewPage>
  );
}
