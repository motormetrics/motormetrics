import { Skeleton } from "@heroui/react";
import type {
  MakeReportData,
  MakeSectionProps,
} from "@web/app/(main)/(dashboard)/cars/makes/[make]/components/make-report";
import { percentage } from "@web/app/(main)/(dashboard)/cars/makes/[make]/components/percentage";
import {
  BarHeader,
  BarRow,
} from "@web/app/(main)/(dashboard)/cars/makes/components/bar-row";
import { SectionHead } from "@web/components/shared/overview";

type ReportProps = Pick<MakeSectionProps, "report">;

/** One bar per fuel type or vehicle type, against the largest. */
function MixRows({
  heading,
  mix,
  report,
}: {
  heading: string;
  mix: "fuelMix" | "vehicleMix";
  report: MakeReportData;
}) {
  const rows = report[mix];
  const leader = rows[0]?.count || 1;

  return (
    <div className="flex flex-col">
      <BarHeader label={heading} trailing="Share" value="Cars" />
      {rows.map((row) => (
        <BarRow
          key={row.name}
          label={
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-semibold">{row.name}</span>
              {"note" in row ? (
                <span className="truncate text-muted text-xs">{row.note}</span>
              ) : null}
            </span>
          }
          percent={(row.count / leader) * 100}
          trailing={percentage(row.count, report.makeTotal)}
          value={row.count.toLocaleString("en-SG")}
        />
      ))}
    </div>
  );
}

/**
 * The period, and that the shares ignore the fuel type filter. A non-breaking
 * space holds the line until the report arrives.
 */
const mixCaption = (report?: MakeReportData) =>
  report ? `${report.periodCaption} · all fuel types` : "\u00a0";

/** Every fuel type the make registered in the period. */
export function MakeFuelMix({ report }: ReportProps) {
  return (
    <section className="flex min-w-0 flex-col gap-4" id="make-fuel-types">
      <SectionHead caption={mixCaption(report)} title="By fuel type" />
      {report ? (
        <MixRows heading="Fuel type" mix="fuelMix" report={report} />
      ) : (
        <Skeleton className="h-40 w-full" />
      )}
    </section>
  );
}

/** Every vehicle type the make registered in the period, as `MakeFuelMix`. */
export function MakeVehicleMix({ report }: ReportProps) {
  return (
    <section className="flex min-w-0 flex-col gap-4" id="make-vehicle-types">
      <SectionHead caption={mixCaption(report)} title="By vehicle type" />
      {report ? (
        <MixRows heading="Vehicle type" mix="vehicleMix" report={report} />
      ) : (
        <Skeleton className="h-40 w-full" />
      )}
    </section>
  );
}
