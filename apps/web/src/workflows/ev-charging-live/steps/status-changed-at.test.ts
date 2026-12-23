import type { ConnectorRecord } from "@web/lib/ev-charging";
import { resolveStatusChangedAt } from "@web/workflows/ev-charging-live/steps/status-changed-at";

const observedAt = new Date("2026-09-03T10:07:00+08:00");
const earlier = new Date("2026-09-03T08:00:00+08:00");

const connector = (
  overrides: Partial<ConnectorRecord> & Pick<ConnectorRecord, "evCpId">,
): ConnectorRecord => ({
  locationId: "L1",
  chargerId: null,
  stationName: null,
  address: null,
  postalCode: null,
  longitude: null,
  latitude: null,
  operator: null,
  operationHours: null,
  position: null,
  plugType: null,
  powerRating: null,
  chargingSpeedKw: null,
  price: 0.7,
  priceType: "$/kWh",
  status: "available",
  ...overrides,
});

describe("resolveStatusChangedAt", () => {
  const previous = new Map([
    ["A", { evCpId: "A", status: "available", statusChangedAt: earlier }],
  ]);

  it("should use the batch time for connectors seen for the first time", () => {
    const changedAt = resolveStatusChangedAt(
      [connector({ evCpId: "A" })],
      new Map(),
      observedAt,
    );

    expect(changedAt.get("A")).toBe(observedAt);
  });

  it("should carry the time forward when the status holds", () => {
    const changedAt = resolveStatusChangedAt(
      [connector({ evCpId: "A", price: 0.75 })],
      previous,
      observedAt,
    );

    expect(changedAt.get("A")).toBe(earlier);
  });

  it("should use the batch time when the status changes", () => {
    const changedAt = resolveStatusChangedAt(
      [connector({ evCpId: "A", status: "occupied" })],
      previous,
      observedAt,
    );

    expect(changedAt.get("A")).toBe(observedAt);
  });
});
