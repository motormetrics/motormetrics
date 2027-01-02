import { PopulationChart } from "@web/app/(main)/(dashboard)/cars/annual/components/population-chart";
import {
  describePopulationTrend,
  type PopulationEntity,
} from "@web/app/(main)/(dashboard)/cars/annual/population-series";
import { axisTicks } from "@web/app/(main)/(dashboard)/components/overview-series";
import { SectionHead, SourceNote } from "@web/components/shared/overview";

/**
 * Every year end on record as a line. The series is computed on the server
 * and the chart is only a client island for its hover tooltip.
 */
export function PopulationByYear({
  entity,
  years,
}: {
  entity: PopulationEntity;
  years: string[];
}) {
  const data = years.map((year, index) => {
    const population = entity.series[index] ?? 0;
    const previous = entity.series[index - 1];
    return {
      change:
        previous === undefined || previous === 0
          ? undefined
          : (population - previous) / previous,
      population,
      year,
    };
  });
  const ticks = axisTicks(entity.series, { zero: false });
  const title = `${entity.name} on the road by year, ${years[0]} to ${years.at(-1)}`;

  return (
    <section className="flex min-w-0 scroll-mt-4 flex-col gap-4" id="vp-trend">
      <SectionHead title={title} />
      <PopulationChart
        data={data}
        label={describePopulationTrend(entity, years) ?? title}
        ticks={ticks}
      />
      <SourceNote>Axis does not start at zero</SourceNote>
    </section>
  );
}
