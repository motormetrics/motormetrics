import { EV_CHARGING_LIVE_CACHE_TAG } from "@web/lib/cache-tags";
import { getEvChargingSnapshot } from "@web/queries/ev-charging/snapshot";
import {
  cacheLifeMock,
  cacheTagMock,
  queueBatch,
  queueSelect,
  resetDbMocks,
} from "@web/queries/test-utils";

const station = {
  locationId: "103851_018989",
  stationName: "Plaza Singapura",
  address: "68 Orchard Road",
  postalCode: "238839",
  longitude: 103.851,
  latitude: 1.301,
};

const group = {
  locationId: "103851_018989",
  operator: "SP Mobility",
  powerRating: "DC",
  chargingSpeedKw: 50,
  price: 0.6,
  priceType: "$/kWh",
  status: "occupied",
  connectors: 2,
};

describe("getEvChargingSnapshot", () => {
  beforeEach(() => {
    resetDbMocks();
  });

  it("should return an empty snapshot before any batch is stored", async () => {
    queueSelect([]);
    queueBatch([[{ observedAt: null }], []]);

    await expect(getEvChargingSnapshot()).resolves.toEqual({
      observedAt: null,
      records: [],
    });
    expect(cacheLifeMock).toHaveBeenCalledWith("max");
    expect(cacheTagMock).toHaveBeenCalledWith(EV_CHARGING_LIVE_CACHE_TAG);
  });

  it("should return each connector group with its station and the batch time", async () => {
    queueSelect([station]);
    queueBatch([[{ observedAt: new Date("2026-09-03T12:55:00Z") }], [group]]);

    await expect(getEvChargingSnapshot()).resolves.toEqual({
      observedAt: "2026-09-03T12:55:00.000Z",
      records: [{ ...station, ...group }],
    });
  });
});
