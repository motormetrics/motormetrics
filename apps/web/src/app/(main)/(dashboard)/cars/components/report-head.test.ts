import { loadRegistrationsReport } from "@web/app/(main)/(dashboard)/cars/components/report-head";
import {
  getMonthlyRegistrationTotals,
  getMonthlyRegistrationTotalsByFuelType,
} from "@web/queries/cars/monthly-registrations";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@web/utils/dates/months", () => ({
  getMonthOrLatest: vi.fn().mockResolvedValue({
    latestMonth: "2026-11",
    month: "2026-11",
    wasAdjusted: false,
  }),
}));

vi.mock("@web/queries/cars", () => ({
  getDistinctFuelTypes: vi
    .fn()
    .mockResolvedValue([{ fuelType: "Electric" }, { fuelType: "Petrol" }]),
}));

vi.mock("@web/queries/cars/monthly-registrations", () => {
  const period = { fuelType: [], period: "2026-10", total: 0, vehicleType: [] };
  const history = [{ month: "2026-11", total: 10 }];

  return {
    getCarsComparison: vi.fn().mockResolvedValue({
      currentMonth: period,
      previousMonth: period,
      previousYear: period,
    }),
    getCarsData: vi.fn().mockResolvedValue({
      fuelType: [{ count: 4, name: "Electric" }],
      month: "2026-11",
      total: 10,
      vehicleType: [],
    }),
    getMonthlyRegistrationTotals: vi.fn().mockResolvedValue(history),
    getMonthlyRegistrationTotalsByFuelType: vi.fn().mockResolvedValue(history),
    getYearToDateByFuelType: vi.fn().mockResolvedValue([]),
  };
});

vi.mock("@web/queries/cars/yearly-statistics", () => ({
  getTopMakesByYear: vi.fn().mockResolvedValue([]),
  getYearlyRegistrations: vi.fn().mockResolvedValue([]),
}));

describe("loadRegistrationsReport", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("should query the fuel type when LTA records it", async () => {
    const report = await loadRegistrationsReport(
      Promise.resolve({ fuelType: "Electric" }),
    );

    expect(getMonthlyRegistrationTotalsByFuelType).toHaveBeenCalledWith(
      "Electric",
      expect.any(Number),
      "2026-11",
    );
    expect(report).toMatchObject({ fuelType: "Electric", value: 4 });
  });

  it("should treat the latest year as part-way for a fuel type last seen earlier", async () => {
    vi.mocked(getMonthlyRegistrationTotalsByFuelType).mockResolvedValueOnce([
      { month: "2025-06", total: 1 },
    ]);

    const report = await loadRegistrationsReport(
      Promise.resolve({ fuelType: "Electric" }),
    );

    expect(report).toMatchObject({
      isYearToDate: true,
      latestMonth: "2025-06",
      year: 2026,
    });
  });

  it("should fall back to every fuel type for an unknown one", async () => {
    const report = await loadRegistrationsReport(
      Promise.resolve({ fuelType: "junk" }),
    );

    expect(getMonthlyRegistrationTotalsByFuelType).not.toHaveBeenCalled();
    expect(getMonthlyRegistrationTotals).toHaveBeenCalledOnce();
    expect(report).toMatchObject({ fuelType: null, value: 10 });
  });
});
