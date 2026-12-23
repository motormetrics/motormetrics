import type { ConnectorGroup } from "@web/queries/ev-charging/snapshot";

/** One connector with sensible defaults; override what the test cares about. */
export const connector = (
  overrides: Partial<ConnectorGroup> = {},
): ConnectorGroup => ({
  locationId: "L1",
  stationName: "Station",
  address: null,
  postalCode: "188537",
  longitude: null,
  latitude: null,
  operator: null,
  powerRating: "AC",
  chargingSpeedKw: 7.4,
  price: 0.7,
  priceType: "$/kWh",
  status: "available",
  connectors: 1,
  ...overrides,
});
