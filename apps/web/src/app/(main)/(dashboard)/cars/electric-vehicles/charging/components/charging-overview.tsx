import {
  formatPerKwh,
  getChargingStats,
} from "@web/app/(main)/(dashboard)/cars/electric-vehicles/charging/components/price-stats";

const formatObservedAt = (iso: string) =>
  new Date(iso).toLocaleString("en-SG", {
    timeZone: "Asia/Singapore",
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

/**
 * The lead in Direction D's head: "11,562 public connectors at 2,776
 * locations, at a median advertised rate of $0.69/kWh."
 */
export async function ChargingLead() {
  const { stats } = await getChargingStats();
  if (!stats) {
    return null;
  }

  const median =
    stats.medianPerKwh === null
      ? ""
      : `, at a median advertised rate of ${formatPerKwh(stats.medianPerKwh)}`;

  return `Singapore has ${stats.connectors.toLocaleString("en-SG")} public EV charging connectors at ${stats.locations.toLocaleString("en-SG")} locations${median}.`;
}

/** The as-of line under the page title: when the snapshot was taken, and where from. */
export async function ChargingSource() {
  const { observedAt } = await getChargingStats();
  if (!observedAt) {
    return null;
  }

  return (
    <>
      Updated {formatObservedAt(observedAt)} SGT · Advertised rates from LTA
      DataMall, refreshed hourly
    </>
  );
}
