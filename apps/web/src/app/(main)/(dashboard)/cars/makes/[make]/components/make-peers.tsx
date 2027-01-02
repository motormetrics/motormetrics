import { cn, Skeleton } from "@heroui/react";
import { NumberValue } from "@heroui-pro/react";
import { slugify } from "@motormetrics/utils/slugify";
import type {
  MakeReportData,
  MakeSectionProps,
} from "@web/app/(main)/(dashboard)/cars/makes/[make]/components/make-report";
import {
  BarHeader,
  BarRow,
} from "@web/app/(main)/(dashboard)/cars/makes/components/bar-row";
import { MakeAvatar } from "@web/components/shared/make-avatar";
import { SectionHead } from "@web/components/shared/overview";
import Link from "next/link";

/** One bar per make against the leader, the current make picked out. */
function PeerRows({
  make,
  report: { logoUrlBySlug, peers },
}: {
  make: string;
  report: MakeReportData;
}) {
  const peerLeader = peers[0]?.count ?? 0;

  return (
    <>
      <BarHeader label="Make" value="Cars" />
      {peers.map(({ count, make: peerMake }) => {
        const isCurrent = peerMake === make;
        const slug = slugify(peerMake);
        return (
          <BarRow
            key={peerMake}
            label={
              <>
                <MakeAvatar
                  logoUrl={logoUrlBySlug[slug] ?? null}
                  make={peerMake}
                  size="sm"
                />
                <Link
                  aria-current={isCurrent ? "page" : undefined}
                  className={cn(
                    "truncate font-semibold no-underline hover:underline",
                    isCurrent
                      ? "text-accent"
                      : "text-foreground hover:text-accent",
                  )}
                  href={`/cars/makes/${slug}`}
                >
                  {peerMake}
                </Link>
              </>
            }
            percent={(count / (peerLeader || 1)) * 100}
            value={
              <NumberValue
                locale="en-SG"
                maximumFractionDigits={0}
                value={count}
              />
            }
          />
        );
      })}
    </>
  );
}

/**
 * The largest makes in the period, the current make among them when it
 * registered any.
 */
export function MakePeers({ make, report }: MakeSectionProps) {
  return (
    <section className="flex min-w-0 flex-col gap-4" id="make-peers">
      <SectionHead
        caption={
          // A non-breaking space holds the caption's line until it arrives.
          report ? `${report.periodCaption} · all fuel types` : "\u00a0"
        }
        link={{ href: "/cars/makes", label: "All makes" }}
        title="Against other makes"
      />
      <div className="flex flex-col">
        {report ? (
          <PeerRows make={make} report={report} />
        ) : (
          <Skeleton className="h-56 w-full" />
        )}
      </div>
    </section>
  );
}
