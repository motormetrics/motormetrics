import { ARFCalculator } from "@web/app/(main)/(dashboard)/cars/arf/components/arf-calculator";
import { CalculatorTabs } from "@web/app/(main)/(dashboard)/cars/parf/components/calculator-panel";
import {
  Hairline,
  OverviewPage,
  SectionLink,
  SourceNote,
} from "@web/components/shared/overview";
import { PageHead } from "@web/components/shared/page-head";
import { StructuredData } from "@web/components/structured-data";
import { SITE_TITLE, SITE_URL } from "@web/config";
import { generateBreadcrumbSchema } from "@web/lib/metadata";
import { baseOpenGraph, baseTwitter } from "@web/lib/metadata/social";
import type { Metadata } from "next";
import type { WebPage, WithContext } from "schema-dts";

const title = "ARF Calculator Singapore";
const description =
  "Calculate the Additional Registration Fee (ARF) on a car from its OMV, band by band, using LTA's current tiers or the earlier schedules.";
export function generateMetadata(): Metadata {
  return {
    title,
    description,
    openGraph: {
      ...baseOpenGraph,
      title,
      description,
      url: `${SITE_URL}/cars/arf`,
    },
    twitter: {
      ...baseTwitter,
      title,
      description,
    },
    alternates: {
      canonical: "/cars/arf",
    },
  };
}

const structuredData: WithContext<WebPage> = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  name: title,
  description,
  url: `${SITE_URL}/cars/arf`,
  publisher: {
    "@type": "Organization",
    name: SITE_TITLE,
    url: SITE_URL,
  },
};

export default function ARFCalculatorPage() {
  return (
    <OverviewPage className="gap-8 max-md:gap-6">
      <StructuredData data={structuredData} />
      <StructuredData
        data={{
          "@context": "https://schema.org",
          ...generateBreadcrumbSchema([
            { name: "Home", path: "/" },
            { name: "Cars", path: "/cars" },
            { name: "ARF", path: "/cars/arf" },
          ]),
        }}
      />

      <PageHead title="ARF calculator" />

      <Hairline />

      <CalculatorTabs current="arf" />

      <ARFCalculator />

      <div className="flex flex-wrap items-center gap-4">
        <SourceNote>Source: LTA.</SourceNote>
        <SectionLink href="/learn/arf">How ARF works</SectionLink>
      </div>
    </OverviewPage>
  );
}
