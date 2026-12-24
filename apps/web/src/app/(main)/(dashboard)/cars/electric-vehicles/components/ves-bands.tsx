import { SubHead } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/sub-head";
import { SourceNote } from "@web/components/shared/overview";

/**
 * Vehicular Emissions Scheme bands, from LTA circular VRL/16/2025. The rates
 * run from 1 January 2026 to 31 December 2027.
 *
 * Static reference content: the bands and their rebates are policy rather than
 * anything the ingestion pipeline tracks, so they change only when the scheme
 * itself does.
 */
export const VES_BANDS = [
  { band: "A", note: "Rebate", 2026: "$22,500", 2027: "$20,000" },
  { band: "B", note: "Neutral", 2026: "$0", 2027: "$0" },
];

export function VesBands() {
  return (
    <div className="flex min-w-0 flex-col gap-4">
      <SubHead
        link={{ href: "/learn", label: "EV ownership guide" }}
        sub="Vehicular Emissions Scheme bands most electric cars qualify for"
        title="VES bands"
      />

      <div className="flex flex-col">
        <div className="flex items-center gap-4 pb-2 font-semibold text-muted text-xs">
          <span className="min-w-0 flex-1">Band</span>
          <span className="w-20 text-right">2026</span>
          <span className="w-20 text-right">2027</span>
        </div>
        <ul className="flex flex-col">
          {VES_BANDS.map((row) => (
            <li className="flex items-center gap-4 py-2" key={row.band}>
              <span className="w-9 font-semibold text-sm">{row.band}</span>
              <span className="min-w-0 flex-1 text-foreground text-sm">
                {row.note}
              </span>
              <span className="w-20 text-right font-semibold tabular-nums">
                {row[2026]}
              </span>
              <span className="w-20 text-right font-semibold tabular-nums">
                {row[2027]}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <SourceNote>
        Rebate for each Vehicular Emissions Scheme band, by year of
        registration.
      </SourceNote>
    </div>
  );
}
