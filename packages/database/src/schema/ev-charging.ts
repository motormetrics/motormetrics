import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  snakeCase,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

/**
 * Publicly accessible EV charging points, one row per connector.
 *
 * Sourced from LTA DataMall's quarterly "Electric Vehicle Charging Points"
 * dataset. `evCpId` is the connector ID LTA assigns at registration and is
 * also the key DataMall's real-time EV charging API uses, so this table can
 * later carry live availability without being reshaped.
 */
export const evChargingPoints = snakeCase.table(
  "ev_charging_points",
  {
    id: uuid().defaultRandom().primaryKey(),
    evCpId: text().notNull(),
    registrationCode: text().notNull(),
    operator: text().notNull(),
    outlets: integer().notNull().default(1),
    plugType: text().notNull(),
    chargingSpeedKw: doublePrecision(),
    postalCode: text(),
    blockHouseNo: text(),
    streetName: text(),
    buildingName: text(),
    floorNo: text(),
    lotNo: text(),
    publiclyAccessible: boolean().notNull().default(true),
    longitude: doublePrecision(),
    latitude: doublePrecision(),
    registrationDate: date(),
    parkingLotType: text(),
  },
  (table) => [
    unique().on(table.evCpId),
    index().on(table.operator),
    index().on(table.plugType),
    index().on(table.registrationDate),
  ],
);

export type InsertEvChargingPoint = typeof evChargingPoints.$inferInsert;
export type SelectEvChargingPoint = typeof evChargingPoints.$inferSelect;

/**
 * Latest observed state of every public connector, one row per `evCpId`.
 *
 * Fed hourly from LTA DataMall's EV Charging Points Batch API and
 * upserted in place, so this table is always the current snapshot. Station
 * and price attributes travel with the connector because the feed nests them
 * under each station and the batch is the only source that carries prices.
 */
export const evConnectorStatus = snakeCase.table(
  "ev_connector_status",
  {
    evCpId: text().primaryKey(),
    /** DataMall's station key: first six decimals of longitude + postal code. */
    locationId: text().notNull(),
    chargerId: text(),
    stationName: text(),
    address: text(),
    postalCode: text(),
    longitude: doublePrecision(),
    latitude: doublePrecision(),
    operator: text(),
    operationHours: text(),
    position: text(),
    plugType: text(),
    /** "AC" or "DC" as the feed labels it. */
    powerRating: text(),
    chargingSpeedKw: doublePrecision(),
    price: doublePrecision(),
    /** Verbatim from the feed, e.g. "$/kWh" or "$/h". */
    priceType: text(),
    /** "available", "occupied" or "unavailable". */
    status: text().notNull(),
    statusChangedAt: timestamp({ withTimezone: true }).notNull(),
    observedAt: timestamp({ withTimezone: true }).notNull(),
  },
  (table) => [
    index().on(table.locationId),
    index().on(table.operator),
    index().on(table.postalCode),
  ],
);

export type InsertEvConnectorStatus = typeof evConnectorStatus.$inferInsert;
export type SelectEvConnectorStatus = typeof evConnectorStatus.$inferSelect;
