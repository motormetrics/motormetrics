import { Skeleton } from "@heroui/react";
import { ComparisonLinks } from "@web/app/(main)/(dashboard)/cars/makes/compare/[pair]/components/comparison-links";
import { COMPARE_PAIRS } from "@web/app/(main)/(dashboard)/cars/makes/compare/[pair]/components/pairs";
import { MakesContentSection } from "@web/app/(main)/(dashboard)/cars/makes/components/makes-content-section";
import {
  FuelTypeRadios,
  PeriodSwitch,
} from "@web/app/(main)/(dashboard)/cars/makes/components/makes-filters";
import { MakesPeriod } from "@web/app/(main)/(dashboard)/cars/makes/components/makes-head";
import {
  Hairline,
  OverviewPage,
  SourceNote,
} from "@web/components/shared/overview";
import { FilterGroup } from "@web/components/shared/page-filters";
import { PageHead } from "@web/components/shared/page-head";
import { PageBody, ScopeControl } from "@web/components/shared/page-layout";
import { StructuredData } from "@web/components/structured-data";
import { SITE_TITLE, SITE_URL } from "@web/config";
import {
  baseOpenGraph,
  baseTwitter,
  makesCardImages,
} from "@web/lib/metadata/social";
import type { Metadata } from "next";
import type { SearchParams } from "nuqs/server";
import { Suspense } from "react";
import type { WebPage, WithContext } from "schema-dts";

const title = "Car Makes in Singapore";
const description =
  "Comprehensive overview of car makes in Singapore. Explore popular brands, discover all available manufacturers, and view registration trends and market statistics.";

const structuredData: WithContext<WebPage> = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: "Makes",
  description,
  url: `${SITE_URL}/cars/makes`,
  publisher: {
    "@type": "Organization",
    name: SITE_TITLE,
    url: SITE_URL,
  },
};

interface PageProps {
  searchParams: Promise<SearchParams>;
}

export const metadata: Metadata = {
  title,
  description,
  openGraph: {
    ...baseOpenGraph,
    images: makesCardImages,
    title,
    description,
    url: `${SITE_URL}/cars/makes`,
  },
  twitter: {
    ...baseTwitter,
    title,
    description,
  },
  alternates: {
    canonical: "/cars/makes",
  },
};

export default function CarMakesPage({ searchParams }: PageProps) {
  const filters = (
    <FilterGroup label="Fuel type">
      <Suspense fallback={<Skeleton className="h-40 w-full" />}>
        <FuelTypeRadios />
      </Suspense>
    </FilterGroup>
  );

  return (
    <OverviewPage className="gap-8 max-md:gap-6">
      <StructuredData data={structuredData} />

      {/* The head carries the title, the period and Share. The period sets
          what the whole page reports on, so it sits in the head; the fuel
          type narrows the page, so it sits in the right sidebar, with a
          "Filters" button in the head where the sidebar does not fit. */}
      <PageHead
        controls={
          <ScopeControl label="Period">
            <Suspense fallback={<Skeleton className="h-10 w-80 max-w-full" />}>
              <PeriodSwitch />
            </Suspense>
          </ScopeControl>
        }
        filters={filters}
        sub={
          <Suspense fallback={<Skeleton className="h-5 w-48" />}>
            <MakesPeriod searchParams={searchParams} />
          </Suspense>
        }
        title="Makes"
      />

      <PageBody filters={filters}>
        <MakesContentSection searchParams={searchParams} />

        <Hairline />

        <ComparisonLinks
          link={{ href: "/cars/makes/compare", label: "Compare any two makes" }}
          pairs={COMPARE_PAIRS}
          title="Popular comparisons"
        />

        <SourceNote>Source: LTA via DataMall.</SourceNote>
      </PageBody>
    </OverviewPage>
  );
}
