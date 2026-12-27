vi.mock("@motormetrics/database/schema", () => ({
  coe: { name: "coe" },
  pqp: { name: "pqp" },
}));

vi.mock("@web/config/workflow", () => ({
  LTA_DATAMALL_BASE_URL: "https://example.com/datamall",
}));

vi.mock("@web/lib/updater", () => ({
  update: vi.fn(),
}));

vi.mock("@web/lib/updater/services/download-file", () => ({
  fetchAndExtractZip: vi.fn(),
}));

import { type UpdaterResult, update } from "@web/lib/updater";
import { fetchAndExtractZip } from "@web/lib/updater/services/download-file";
import { updateCoe, updatePqp } from "@web/workflows/coe/steps/process-data";

const mockResult = (overrides?: Partial<UpdaterResult>): UpdaterResult => ({
  table: "coe",
  recordsProcessed: 0,
  periods: [],
  message: "",
  timestamp: new Date().toISOString(),
  ...overrides,
});

const mockExtractedFiles = new Map([
  ["M11-coe_results.csv", "/tmp/M11-coe_results.csv"],
  ["M11-coe_results_pqp.csv", "/tmp/M11-coe_results_pqp.csv"],
]);

type CsvConfig = {
  csvTransformOptions?: {
    columnMapping?: Record<string, string>;
    fields?: Record<string, (value: string) => number>;
  };
};

describe("COE imports", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(fetchAndExtractZip).mockResolvedValue(mockExtractedFiles);
    vi.mocked(update).mockResolvedValue(mockResult());
  });

  it.each([
    [updateCoe, "/tmp/M11-coe_results.csv"],
    [updatePqp, "/tmp/M11-coe_results_pqp.csv"],
  ])("should import its own CSV from the ZIP (%#)", async (run, filePath) => {
    await run();

    expect(fetchAndExtractZip).toHaveBeenCalledWith(
      "https://example.com/datamall/COE Bidding Results.zip",
    );
    expect(update).toHaveBeenCalledOnce();
    expect(vi.mocked(update).mock.calls[0][0]).toMatchObject({
      filePath,
      period: "month",
    });
  });

  it.each([
    [updateCoe, "M11-coe_results.csv"],
    [updatePqp, "M11-coe_results_pqp.csv"],
  ])("should throw when its CSV is missing (%#)", async (run, filename) => {
    vi.mocked(fetchAndExtractZip).mockResolvedValue(
      new Map([["unexpected.csv", "/tmp/unexpected.csv"]]),
    );

    await expect(run()).rejects.toThrow(`Expected ${filename} in ZIP`);
  });

  it("should map and parse the COE columns", async () => {
    await updateCoe();

    const { csvTransformOptions } = vi.mocked(update).mock
      .calls[0][0] as CsvConfig;
    expect(csvTransformOptions?.columnMapping).toEqual({
      bidding_no: "biddingNo",
      vehicle_class: "vehicleClass",
      bids_success: "bidsSuccess",
      bids_received: "bidsReceived",
    });
    for (const field of ["quota", "bidsSuccess", "bidsReceived", "premium"]) {
      expect(csvTransformOptions?.fields?.[field]("1,234")).toBe(1234);
    }
  });

  it("should map and parse the PQP columns", async () => {
    await updatePqp();

    const { csvTransformOptions } = vi.mocked(update).mock
      .calls[0][0] as CsvConfig;
    expect(csvTransformOptions?.columnMapping).toEqual({
      vehicle_class: "vehicleClass",
    });
    expect(csvTransformOptions?.fields?.pqp("45,000")).toBe(45000);
  });

  it.each([
    "45000.5",
    "45000 est.",
    "",
    "-",
  ])("should refuse %j as a premium", async (value) => {
    await updatePqp();

    const { csvTransformOptions } = vi.mocked(update).mock
      .calls[0][0] as CsvConfig;
    expect(() => csvTransformOptions?.fields?.pqp(value)).toThrow();
  });
});
