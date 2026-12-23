import "@web/queries/test-utils";
import { connector } from "@web/queries/ev-charging/fixtures";
import { getEvChargingMapSites } from "@web/queries/ev-charging/map-sites";
import { getEvChargingSnapshot } from "@web/queries/ev-charging/snapshot";

vi.mock("@web/queries/ev-charging/snapshot", () => ({
  getEvChargingSnapshot: vi.fn(),
}));

describe("getEvChargingMapSites", () => {
  it("should place each location once with its status counts", async () => {
    vi.mocked(getEvChargingSnapshot).mockResolvedValue({
      observedAt: "2026-09-04T10:00:00.000Z",
      records: [
        connector({ latitude: 1.3, longitude: 103.8 }),
        connector({
          latitude: 1.3,
          longitude: 103.8,
          status: "occupied",
          powerRating: "DC",
          chargingSpeedKw: 120,
          connectors: 2,
        }),
        connector({
          latitude: 1.3,
          longitude: 103.8,
          status: "unavailable",
        }),
        connector({
          locationId: "L2",
          stationName: "No coordinates",
        }),
      ],
    });

    await expect(getEvChargingMapSites()).resolves.toEqual([
      expect.objectContaining({
        locationId: "L1",
        latitude: 1.3,
        longitude: 103.8,
        connectors: 4,
        dcConnectors: 2,
        maxSpeedKw: 120,
        available: 1,
        occupied: 2,
        unavailable: 1,
      }),
    ]);
  });

  it("should use the first connector that carries coordinates", async () => {
    vi.mocked(getEvChargingSnapshot).mockResolvedValue({
      observedAt: null,
      records: [connector(), connector({ latitude: 1.35, longitude: 103.9 })],
    });

    const [site] = await getEvChargingMapSites();
    expect(site).toMatchObject({ latitude: 1.35, longitude: 103.9 });
  });
});
