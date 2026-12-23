import { db } from "@motormetrics/database/client";
import {
  evConnectorStatus,
  type InsertEvConnectorStatus,
} from "@motormetrics/database/schema";
import {
  DataMallUnavailableError,
  extractLastUpdated,
  fetchBatch,
  parseBatch,
} from "@web/lib/ev-charging";
import {
  type PreviousConnectorState,
  resolveStatusChangedAt,
} from "@web/workflows/ev-charging-live/steps/status-changed-at";
import { max, sql } from "drizzle-orm";

// Neon's HTTP endpoint caps a statement at 32,767 bound parameters. The status
// upsert binds 19 columns a row, so 1,500 rows stays well under it.
const BATCH_SIZE = 1500;

/**
 * Why a run wrote nothing: no DataMall key is configured, DataMall is down for
 * maintenance, or the feed has not moved past the batch already stored. `null`
 * means the batch was ingested.
 */
type SkipReason =
  | "missing-account-key"
  | "datamall-unavailable"
  | "already-ingested";

export interface IngestResult {
  skipped: SkipReason | null;
  connectors: number;
  locations: number;
  observedAt: string;
}

const chunk = <T>(items: T[], size: number): T[][] => {
  const chunks: T[][] = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
};

const skipped = (reason: SkipReason, observedAt: Date): IngestResult => ({
  skipped: reason,
  connectors: 0,
  locations: 0,
  observedAt: observedAt.toISOString(),
});

export const ingestLiveSnapshot = async (): Promise<IngestResult> => {
  const accountKey = process.env.LTA_DATAMALL_ACCOUNT_KEY;
  if (!accountKey) {
    return skipped("missing-account-key", new Date());
  }

  let payload: unknown;
  try {
    payload = await fetchBatch(accountKey);
  } catch (error) {
    // Retrying inside a maintenance window only fails again; the next
    // scheduled run picks the feed back up.
    if (error instanceof DataMallUnavailableError) {
      return skipped("datamall-unavailable", new Date());
    }
    throw error;
  }
  // Stamp rows with the feed's own time, so they follow the data and not the
  // cron.
  const observedAt = extractLastUpdated(payload) ?? new Date();
  const records = parseBatch(payload);
  if (records.length === 0) {
    throw new Error("EVCBatch file parsed to zero connectors");
  }

  // The file is regenerated every five minutes but the cron may land on the
  // same one twice; there is nothing new to write the second time.
  const [latest] = await db
    .select({ observedAt: max(evConnectorStatus.observedAt) })
    .from(evConnectorStatus);
  if (
    latest?.observedAt &&
    new Date(latest.observedAt).getTime() >= observedAt.getTime()
  ) {
    return skipped("already-ingested", observedAt);
  }

  const previousRows = await db
    .select({
      evCpId: evConnectorStatus.evCpId,
      status: evConnectorStatus.status,
      statusChangedAt: evConnectorStatus.statusChangedAt,
    })
    .from(evConnectorStatus);
  const previous = new Map<string, PreviousConnectorState>(
    previousRows.map((row) => [row.evCpId, row]),
  );

  const statusChangedAt = resolveStatusChangedAt(records, previous, observedAt);

  const statusRows: InsertEvConnectorStatus[] = records.map((record) => ({
    ...record,
    statusChangedAt: statusChangedAt.get(record.evCpId) ?? observedAt,
    observedAt,
  }));

  for (const rows of chunk(statusRows, BATCH_SIZE)) {
    await db
      .insert(evConnectorStatus)
      .values(rows)
      .onConflictDoUpdate({
        target: evConnectorStatus.evCpId,
        set: {
          locationId: sql`excluded.location_id`,
          chargerId: sql`excluded.charger_id`,
          stationName: sql`excluded.station_name`,
          address: sql`excluded.address`,
          postalCode: sql`excluded.postal_code`,
          longitude: sql`excluded.longitude`,
          latitude: sql`excluded.latitude`,
          operator: sql`excluded.operator`,
          operationHours: sql`excluded.operation_hours`,
          position: sql`excluded.position`,
          plugType: sql`excluded.plug_type`,
          powerRating: sql`excluded.power_rating`,
          chargingSpeedKw: sql`excluded.charging_speed_kw`,
          price: sql`excluded.price`,
          priceType: sql`excluded.price_type`,
          status: sql`excluded.status`,
          statusChangedAt: sql`excluded.status_changed_at`,
          observedAt: sql`excluded.observed_at`,
        },
      });
  }

  return {
    skipped: null,
    connectors: records.length,
    locations: new Set(records.map((record) => record.locationId)).size,
    observedAt: observedAt.toISOString(),
  };
};
