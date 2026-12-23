vi.mock("@web/queries/ev-charging/snapshot", () => ({
  getEvChargingSnapshot: vi.fn(),
}));

import "@web/queries/test-utils";
import { connector } from "@web/queries/ev-charging/fixtures";
import { getEvChargingLiveSummary } from "@web/queries/ev-charging/live-summary";
import { getEvChargingSnapshot } from "@web/queries/ev-charging/snapshot";

const records = [
  connector(),
  connector({ status: "occupied", connectors: 3 }),
  connector({ status: "unavailable", locationId: "L2" }),
  connector({ locationId: "L3", postalCode: "520618" }),
];

describe("getEvChargingLiveSummary", () => {
  beforeEach(() => {
    vi.mocked(getEvChargingSnapshot).mockResolvedValue({
      observedAt: "2026-09-03T12:55:00.000Z",
      records,
    });
  });

  it("should count connectors by status and distinct locations", async () => {
    await expect(getEvChargingLiveSummary()).resolves.toEqual({
      connectors: 6,
      locations: 3,
      available: 2,
      occupied: 3,
      unavailable: 1,
      observedAt: "2026-09-03T12:55:00.000Z",
    });
  });

  it("should restrict to a district", async () => {
    await expect(
      getEvChargingLiveSummary("tampines-pasir-ris"),
    ).resolves.toMatchObject({ connectors: 1, locations: 1, available: 1 });
  });

  it("should return zeros for an empty snapshot", async () => {
    vi.mocked(getEvChargingSnapshot).mockResolvedValueOnce({
      observedAt: null,
      records: [],
    });

    await expect(getEvChargingLiveSummary()).resolves.toEqual({
      connectors: 0,
      locations: 0,
      available: 0,
      occupied: 0,
      unavailable: 0,
      observedAt: null,
    });
  });
});
