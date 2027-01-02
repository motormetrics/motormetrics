import { slugify } from "@motormetrics/utils/slugify";
import { TableDisclosure } from "@web/app/(main)/(dashboard)/cars/makes/compare/[pair]/components/disclosure";
import { ConcentrationCard } from "@web/app/(main)/(dashboard)/cars/makes/components/concentration-card";
import { MakesIndex } from "@web/app/(main)/(dashboard)/cars/makes/components/makes-index";
import { SectionErrorBoundary } from "@web/components/error-boundary";
import { Hairline } from "@web/components/shared/overview";
import { StructuredData } from "@web/components/structured-data";
import { SITE_URL } from "@web/config";
import { generateItemListSchema } from "@web/lib/metadata";
import { getDistinctMakes } from "@web/queries/cars/filter-options";
import Link from "next/link";
import type { SearchParams } from "nuqs/server";

async function MakesItemList() {
  const makes = await getDistinctMakes();

  return (
    <StructuredData
      data={{
        "@context": "https://schema.org",
        ...generateItemListSchema(
          "Car Makes in Singapore",
          makes.map(({ make }) => ({
            name: make,
            url: `${SITE_URL}/cars/makes/${slugify(make)}`,
          })),
        ),
      }}
    />
  );
}

/**
 * Every make as a plain link, closed by default. The index above only shows
 * makes with registrations in the selected period, so this keeps a link in the
 * HTML to the pages of makes no longer sold.
 */
export async function MakesDirectory() {
  const makes = await getDistinctMakes();

  return (
    <TableDisclosure title={`All ${makes.length} makes`}>
      <ul className="flex flex-wrap gap-x-4 gap-y-2">
        {makes.map(({ make }) => (
          <li key={make}>
            <Link
              className="font-medium text-muted text-sm transition-colors hover:text-accent"
              href={`/cars/makes/${slugify(make)}`}
            >
              {make}
            </Link>
          </li>
        ))}
      </ul>
    </TableDisclosure>
  );
}

/**
 * The share bar, the ranked list and the directory. None is wrapped whole in a
 * Suspense boundary: the headings and the directory stay in the static shell,
 * and boundaries sit around the parts that wait on the search params.
 */
export function MakesContentSection({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <>
      <MakesItemList />

      <SectionErrorBoundary title="Share of new cars unavailable">
        <ConcentrationCard searchParams={searchParams} />
      </SectionErrorBoundary>

      <Hairline />

      <SectionErrorBoundary title="Makes list unavailable">
        <MakesIndex searchParams={searchParams} />
      </SectionErrorBoundary>

      <SectionErrorBoundary title="Makes directory unavailable">
        <MakesDirectory />
      </SectionErrorBoundary>
    </>
  );
}
