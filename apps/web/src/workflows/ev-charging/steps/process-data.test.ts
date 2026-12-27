vi.mock("@motormetrics/database/schema", () => ({
  evChargingPoints: { name: "ev_charging_points" },
}));

vi.mock("@web/lib/updater", () => ({
  update: vi.fn(),
}));

import fs from "node:fs/promises";
import { type UpdaterResult, update } from "@web/lib/updater";
import {
  type CSVTransformOptions,
  processCsv,
} from "@web/lib/updater/services/process-csv";
import {
  toIsoDate,
  toOutlets,
  toPubliclyAccessible,
  updateEvChargingPoints,
} from "@web/workflows/ev-charging/steps/process-data";

const mockResult = (overrides?: Partial<UpdaterResult>): UpdaterResult => ({
  table: "ev_charging_points",
  recordsProcessed: 0,
  periods: [],
  message: "",
  timestamp: new Date().toISOString(),
  ...overrides,
});

describe("updateEvChargingPoints", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should download the quarterly charging points archive", async () => {
    vi.mocked(update).mockResolvedValueOnce(mockResult());

    await updateEvChargingPoints();

    expect(vi.mocked(update).mock.calls[0][0]).toMatchObject({
      url: "https://datamall.lta.gov.sg/content/dam/datamall/datasets/Facts_Figures/Electric-Vehicle-Charging-Network/EVChargingPoints.zip",
    });
  });

  it("should return the result from update", async () => {
    const expected = mockResult({
      recordsProcessed: 11353,
      message: "11353 record(s) inserted",
    });
    vi.mocked(update).mockResolvedValueOnce(expected);

    const result = await updateEvChargingPoints();

    expect(update).toHaveBeenCalledTimes(1);
    expect(result).toEqual(expected);
  });

  it("should keep postal codes intact by disabling dynamic typing", async () => {
    vi.mocked(update).mockResolvedValueOnce(mockResult());

    await updateEvChargingPoints();

    const config = vi.mocked(update).mock.calls[0][0] as {
      csvTransformOptions?: { dynamicTyping?: boolean };
    };
    expect(config.csvTransformOptions?.dynamicTyping).toBe(false);
  });

  it("should map the DataMall headers onto schema columns", async () => {
    vi.mocked(update).mockResolvedValueOnce(mockResult());

    await updateEvChargingPoints();

    const config = vi.mocked(update).mock.calls[0][0] as {
      csvTransformOptions?: { columnMapping?: Record<string, string> };
    };
    expect(config.csvTransformOptions?.columnMapping).toMatchObject({
      "EV Charger Registration Code": "registrationCode",
      "No. of Charging Outlets": "outlets",
      "charging Speed": "chargingSpeedKw",
      PostalCode: "postalCode",
      "Is the charger publicly accessible?": "publiclyAccessible",
      "Registration Date": "registrationDate",
    });
  });

  it.each([
    ["evCpld", "the Nov 2026 misspelling"],
    ["evCpId", "the correct spelling"],
  ])("should fill every column when the ID header is %s (%s)", async (idHeader) => {
    vi.mocked(update).mockResolvedValueOnce(mockResult());
    await updateEvChargingPoints();
    const { csvTransformOptions } = vi.mocked(update).mock.calls[0][0] as {
      csvTransformOptions: CSVTransformOptions<Record<string, unknown>>;
    };
    // Header and row as published, including the BOM and two unnamed columns.
    const readFile = vi
      .spyOn(fs, "readFile")
      .mockResolvedValue(
        [
          `\uFEFFEV Charger Registration Code,operator,No. of Charging Outlets,${idHeader},plugType,charging Speed,PostalCode,Block/House No,Street Name,Building Name,Floor No,Lot No,Is the charger publicly accessible?,longitude,latitude,Registration Date,Type of Parking Lot,,`,
          "R102607F,VOLT SINGAPORE PTE. LTD.,1,R102607F-001,Type 2,22,648886,1,JURONG WEST CENTRAL 2,JP1,B2,231,Yes,103.706685,1.339452,8/4/2024,,,",
        ].join("\r\n"),
      );

    const rows = await processCsv("charging-points.csv", csvTransformOptions);
    readFile.mockRestore();

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      evCpId: "R102607F-001",
      registrationCode: "R102607F",
      operator: "VOLT SINGAPORE PTE. LTD.",
      outlets: 1,
      plugType: "Type 2",
      chargingSpeedKw: 22,
      postalCode: "648886",
      blockHouseNo: "1",
      streetName: "JURONG WEST CENTRAL 2",
      buildingName: "JP1",
      floorNo: "B2",
      lotNo: "231",
      publiclyAccessible: true,
      longitude: 103.706685,
      latitude: 1.339452,
      registrationDate: "2024-04-08",
      parkingLotType: null,
    });
  });
});

describe("field transforms", () => {
  it("should parse d/M/yyyy registration dates into ISO dates", () => {
    expect(toIsoDate("10/6/2025")).toBe("2025-06-10");
    expect(toIsoDate("14/02/2024")).toBe("2024-02-14");
  });

  it("should return null for blank or malformed registration dates", () => {
    expect(toIsoDate("")).toBeNull();
    expect(toIsoDate("   ")).toBeNull();
    expect(toIsoDate("not a date")).toBeNull();
    expect(toIsoDate("31/13/2025")).toBeNull();
  });

  it("should default outlets to 1 when missing", () => {
    expect(toOutlets("2")).toBe(2);
    expect(toOutlets("")).toBe(1);
  });

  it("should read the public accessibility flag", () => {
    expect(toPubliclyAccessible("Yes")).toBe(true);
    expect(toPubliclyAccessible("yes ")).toBe(true);
    expect(toPubliclyAccessible("No")).toBe(false);
    expect(toPubliclyAccessible("")).toBe(false);
  });
});
