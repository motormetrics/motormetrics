import { Skeleton } from "@heroui/react";
import { formatCurrency } from "@motormetrics/utils/format-currency";
import { formatMonth } from "@web/app/(main)/(dashboard)/coe/components/coe-exercise-utils";
import { TermTabs } from "@web/app/(main)/(dashboard)/coe/pqp/components/pqp-filters";
import {
  PQPCalculator,
  PQPMonths,
  PQPRates,
  PQPTrend,
} from "@web/app/(main)/(dashboard)/coe/pqp/components/pqp-report";
import type { PQPPageProps } from "@web/app/(main)/(dashboard)/coe/pqp/components/pqp-view";
import { SectionErrorBoundary } from "@web/components/error-boundary";
import {
  Hairline,
  OverviewPage,
  SectionLink,
  SourceNote,
} from "@web/components/shared/overview";
import { FilterGroup } from "@web/components/shared/page-filters";
import { PageHead } from "@web/components/shared/page-head";
import { PageBody } from "@web/components/shared/page-layout";
import { StructuredData } from "@web/components/structured-data";
import { SITE_TITLE, SITE_URL } from "@web/config";
import { generateBreadcrumbSchema } from "@web/lib/metadata";
import { baseOpenGraph, baseTwitter } from "@web/lib/metadata/social";
import { getPQPOverview } from "@web/queries/coe";
import type { Metadata } from "next";
import { Suspense } from "react";
import type { WebPage, WithContext } from "schema-dts";

const title = "Latest PQP Rates for COE Renewal";
const description =
  "Current PQP (Prevailing Quota Premium) rates for Cat A and Cat B COE renewal in Singapore, averaged over the last 3 months of COE prices.";

export async function generateMetadata(): Promise<Metadata> {
  const { latestMonth, categorySummaries } = await getPQPOverview();
  const categoryA = categorySummaries.find(
    (summary) => summary.category === "Category A",
  );
  const categoryB = categorySummaries.find(
    (summary) => summary.category === "Category B",
  );

  // The month's rates in the title and snippet answer a "pqp coe renewal"
  // search before the click, and change with every monthly publication.
  const hasRates =
    latestMonth !== null &&
    categoryA !== undefined &&
    categoryB !== undefined &&
    categoryA.pqpRate > 0 &&
    categoryB.pqpRate > 0;
  const metadataTitle = hasRates
    ? `COE PQP ${formatMonth(latestMonth, "short")}: Cat A ${formatCurrency(categoryA.pqpRate)}, Cat B ${formatCurrency(categoryB.pqpRate)}`
    : title;
  const metadataDescription = hasRates
    ? `${formatMonth(latestMonth)} PQP for COE renewal: Cat A ${formatCurrency(categoryA.pqpRate)}, Cat B ${formatCurrency(categoryB.pqpRate)}. 5-year renewal at 50% of PQP: Cat A ${formatCurrency(categoryA.pqpCost5Year)}, Cat B ${formatCurrency(categoryB.pqpCost5Year)}.`
    : description;

  return {
    title: metadataTitle,
    description: metadataDescription,
    openGraph: {
      ...baseOpenGraph,
      title: metadataTitle,
      description: metadataDescription,
      url: `${SITE_URL}/coe/pqp`,
    },
    twitter: {
      ...baseTwitter,
      title: metadataTitle,
      description: metadataDescription,
    },
    alternates: {
      canonical: "/coe/pqp",
    },
  };
}

const structuredData: WithContext<WebPage> = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: title,
  description,
  url: `${SITE_URL}/coe/pqp`,
  publisher: {
    "@type": "Organization",
    name: SITE_TITLE,
    url: SITE_URL,
  },
};

/** The month the rates were published for, under the title. */
async function LatestMonth() {
  const { latestMonth } = await getPQPOverview();
  return latestMonth ? formatMonth(latestMonth) : null;
}

export default function PQPRatesPage({ searchParams }: PQPPageProps) {
  const filters = (
    <FilterGroup label="Renewal term">
      <Suspense fallback={<Skeleton className="h-10 w-72" />}>
        <TermTabs />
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
            { name: "PQP", path: "/coe/pqp" },
          ]),
        }}
      />

      {/* The head carries the title, the month and Share. The term changes
          the chart and the monthly list, so it sits in the right sidebar, with
          a "Filters" button in the head where the sidebar does not fit. */}
      <PageHead
        filters={filters}
        sub={
          <Suspense fallback={<Skeleton className="h-5 w-32" />}>
            <LatestMonth />
          </Suspense>
        }
        title="PQP rates"
      />

      <PageBody filters={filters}>
        <PQPRates />
        <Hairline />
        <PQPTrend searchParams={searchParams} />
        <Hairline />
        <PQPMonths searchParams={searchParams} />
      </PageBody>

      {/* The calculator runs the full width, below the sidebar. */}
      <PageBody>
        <Hairline />
        <SectionErrorBoundary title="Renewal calculator unavailable">
          <PQPCalculator />
        </SectionErrorBoundary>

        <div className="flex flex-wrap items-center gap-4">
          <SourceNote>Source: LTA via DataMall.</SourceNote>
          <SectionLink href="/learn/pqp">How COE renewal works</SectionLink>
        </div>
      </PageBody>
    </OverviewPage>
  );
}
