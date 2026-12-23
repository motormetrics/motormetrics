import { db } from "@motormetrics/database/client";
import { evConnectorStatus } from "@motormetrics/database/schema";
import { EV_CHARGING_LIVE_CACHE_TAG } from "@web/lib/cache-tags";
import type { ConnectorStatus } from "@web/lib/ev-charging";
import { count, eq, max, min } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

interface EvChargingStation {
  locationId: string;
  stationName: string | null;
  address: string | null;
  postalCode: string | null;
  longitude: number | null;
  latitude: number | null;
}

interface StationConnectors {
  locationId: string;
  operator: string | null;
  powerRating: string | null;
  chargingSpeedKw: number | null;
  price: number | null;
  priceType: string | null;
  status: ConnectorStatus;
  /** How many connectors at the station share everything above. */
  connectors: number;
}

/** Identical connectors at one station, counted together. */
export type ConnectorGroup = EvChargingStation & StationConnectors;

export interface EvChargingSnapshot {
  /** ISO timestamp the feed reports for itself; `null` when unavailable. */
  observedAt: string | null;
  records: ConnectorGroup[];
}

/**
 * Restricts to the workflow's latest batch: it never deletes a connector that
 * drops out of the feed, so older rows are no longer current.
 */
const inLatestBatch = () =>
  eq(
    evConnectorStatus.observedAt,
    db
      .select({ observedAt: max(evConnectorStatus.observedAt) })
      .from(evConnectorStatus),
  );

/**
 * One row per station. Station attributes repeat on every connector, so
 * `min()` is only a way to pick one.
 */
async function getStations(): Promise<EvChargingStation[]> {
  "use cache: remote";
  cacheLife("max");
  cacheTag(EV_CHARGING_LIVE_CACHE_TAG);

  return db
    .select({
      locationId: evConnectorStatus.locationId,
      stationName: min(evConnectorStatus.stationName),
      address: min(evConnectorStatus.address),
      postalCode: min(evConnectorStatus.postalCode),
      longitude: min(evConnectorStatus.longitude),
      latitude: min(evConnectorStatus.latitude),
    })
    .from(evConnectorStatus)
    .where(inLatestBatch())
    .groupBy(evConnectorStatus.locationId);
}

/** Every station's connectors, with identical ones collapsed into a count. */
async function getStationConnectors(): Promise<{
  observedAt: string | null;
  connectors: StationConnectors[];
}> {
  "use cache: remote";
  cacheLife("max");
  cacheTag(EV_CHARGING_LIVE_CACHE_TAG);

  const columns = {
    locationId: evConnectorStatus.locationId,
    operator: evConnectorStatus.operator,
    powerRating: evConnectorStatus.powerRating,
    chargingSpeedKw: evConnectorStatus.chargingSpeedKw,
    price: evConnectorStatus.price,
    priceType: evConnectorStatus.priceType,
    status: evConnectorStatus.status,
  };

  const [[latest], rows] = await db.batch([
    db
      .select({ observedAt: max(evConnectorStatus.observedAt) })
      .from(evConnectorStatus),
    db
      .select({ ...columns, connectors: count() })
      .from(evConnectorStatus)
      .where(inLatestBatch())
      .groupBy(...Object.values(columns))
      .orderBy(evConnectorStatus.locationId, evConnectorStatus.operator),
  ]);

  return {
    observedAt: latest?.observedAt?.toISOString() ?? null,
    // The workflow stores `ConnectorStatus` values, already mapped from the
    // feed's codes.
    connectors: rows.map((row) => ({
      ...row,
      status: row.status as ConnectorStatus,
    })),
  };
}

/**
 * The current state of the public charging network, as the `ev-charging-live`
 * workflow last stored it.
 *
 * Read from Postgres rather than from LTA DataMall: the workflow already
 * downloads the batch file, in a step that retries, and stores every
 * connector. Fetching the file again here put DataMall on the page's render
 * path, so a DataMall 500 failed the page. Until the workflow has stored a
 * batch the snapshot is empty and the pages show their empty state.
 *
 * The built-in `max` profile puts the timer far enough out to be a backstop:
 * the workflow busts the tag after each ingest, and that is what refreshes
 * these figures in practice. Mind that the shortest cache life on a route
 * sets how often Vercel regenerates the whole page — which is why an earlier
 * one-minute profile burned the Hobby ISR-write and CPU quotas.
 *
 * Postgres groups the ~12,000 connectors before sending them, and the two
 * halves are cached remotely, so each is read once per ingest. They are apart
 * because each has to stay well under the Vercel Runtime Cache 2 MB item
 * limit: one row per connector was about 5 MB. This function is not cached
 * itself, so call it from a cached query that returns something smaller.
 */
export async function getEvChargingSnapshot(): Promise<EvChargingSnapshot> {
  const [stations, { observedAt, connectors }] = await Promise.all([
    getStations(),
    getStationConnectors(),
  ]);
  const stationById = new Map(
    stations.map((station) => [station.locationId, station]),
  );

  return {
    observedAt,
    records: connectors.flatMap((group) => {
      const station = stationById.get(group.locationId);
      return station ? [{ ...station, ...group }] : [];
    }),
  };
}
