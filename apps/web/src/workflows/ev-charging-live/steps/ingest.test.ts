const insertChain = {
  values: vi.fn(() => ({ onConflictDoUpdate: vi.fn(async () => undefined) })),
};
const selectChain = {
  from: vi.fn<() => Promise<unknown[]>>(async () => []),
};

vi.mock("@motormetrics/database/client", () => ({
  db: {
    select: vi.fn(() => selectChain),
    insert: vi.fn(() => insertChain),
  },
}));

vi.mock("@motormetrics/database/schema", () => ({
  evChargingEvents: {},
  evConnectorStatus: { evCpId: "ev_cp_id", observedAt: "observed_at" },
  evLocationHourly: { locationId: "location_id", hour: "hour" },
}));

vi.mock("drizzle-orm", async (importOriginal) => ({
  ...(await importOriginal<typeof import("drizzle-orm")>()),
  max: vi.fn(),
  sql: Object.assign(vi.fn(), { raw: vi.fn() }),
}));

vi.mock("@web/lib/ev-charging", async (importOriginal) => ({
  DataMallUnavailableError: (
    await importOriginal<typeof import("@web/lib/ev-charging")>()
  ).DataMallUnavailableError,
  extractLastUpdated: vi.fn(),
  fetchBatch: vi.fn(),
  parseBatch: vi.fn(),
}));

import { db } from "@motormetrics/database/client";
import {
  DataMallUnavailableError,
  extractLastUpdated,
  fetchBatch,
  parseBatch,
} from "@web/lib/ev-charging";
import { ingestLiveSnapshot } from "@web/workflows/ev-charging-live/steps/ingest";

const record = (evCpId: string, locationId = "L1") => ({
  evCpId,
  locationId,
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
  powerRating: "AC",
  chargingSpeedKw: null,
  price: 0.7,
  priceType: "$/kWh",
  status: "available" as const,
});

describe("ingestLiveSnapshot", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    selectChain.from.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("should skip when no account key is configured", async () => {
    vi.stubEnv("LTA_DATAMALL_ACCOUNT_KEY", "");

    await expect(ingestLiveSnapshot()).resolves.toMatchObject({
      skipped: "missing-account-key",
      connectors: 0,
    });
    expect(fetchBatch).not.toHaveBeenCalled();
  });

  it("should skip when DataMall is down for maintenance", async () => {
    vi.stubEnv("LTA_DATAMALL_ACCOUNT_KEY", "key");
    vi.mocked(fetchBatch).mockRejectedValue(new DataMallUnavailableError(404));

    await expect(ingestLiveSnapshot()).resolves.toMatchObject({
      skipped: "datamall-unavailable",
      connectors: 0,
    });
    expect(db.insert).not.toHaveBeenCalled();
  });

  it("should still fail on other fetch errors", async () => {
    vi.stubEnv("LTA_DATAMALL_ACCOUNT_KEY", "key");
    vi.mocked(fetchBatch).mockRejectedValue(new Error("401 Unauthorized"));

    await expect(ingestLiveSnapshot()).rejects.toThrow("401 Unauthorized");
  });

  it("should throw when the file parses to nothing", async () => {
    vi.stubEnv("LTA_DATAMALL_ACCOUNT_KEY", "key");
    vi.mocked(fetchBatch).mockResolvedValueOnce({});
    vi.mocked(parseBatch).mockReturnValueOnce([]);

    await expect(ingestLiveSnapshot()).rejects.toThrow("zero connectors");
  });

  it("should skip a batch that is already stored", async () => {
    vi.stubEnv("LTA_DATAMALL_ACCOUNT_KEY", "key");
    const observedAt = new Date("2026-09-03T12:55:00Z");
    vi.mocked(fetchBatch).mockResolvedValueOnce({});
    vi.mocked(parseBatch).mockReturnValueOnce([record("A")]);
    vi.mocked(extractLastUpdated).mockReturnValueOnce(observedAt);
    selectChain.from.mockResolvedValueOnce([{ observedAt }]);

    await expect(ingestLiveSnapshot()).resolves.toMatchObject({
      skipped: "already-ingested",
      observedAt: observedAt.toISOString(),
    });
    expect(db.insert).not.toHaveBeenCalled();
  });

  it("should write only the status rows for a new batch", async () => {
    vi.stubEnv("LTA_DATAMALL_ACCOUNT_KEY", "key");
    vi.mocked(fetchBatch).mockResolvedValueOnce({});
    vi.mocked(parseBatch).mockReturnValueOnce([record("A"), record("B", "L2")]);
    vi.mocked(extractLastUpdated).mockReturnValueOnce(null);
    selectChain.from
      .mockResolvedValueOnce([{ observedAt: null }])
      .mockResolvedValueOnce([]);

    const result = await ingestLiveSnapshot();

    expect(result).toMatchObject({
      skipped: null,
      connectors: 2,
      locations: 2,
      events: 2,
    });
    // Status upsert only: the events insert and hourly upsert are paused.
    // expect(db.insert).toHaveBeenCalledTimes(3);
    expect(db.insert).toHaveBeenCalledTimes(1);
  });
});
