import {
  getEvMarketShare,
  getEvMonthlyTrend,
} from "@web/queries/cars/electric-vehicles";
import {
  cacheLifeMock,
  monthLimits,
  queueSelect,
  resetDbMocks,
} from "@web/queries/test-utils";
import { describe, expect, it } from "vitest";

describe("electric vehicle queries", () => {
  beforeEach(() => {
    resetDbMocks();
  });

  it("should split registrations into BEV, PHEV and hybrid", async () => {
    queueSelect([
      { month: "2024-01", fuelType: "Electric", count: 10 },
      { month: "2024-01", fuelType: "Petrol-Electric", count: 4 },
      { month: "2024-01", fuelType: "Petrol-Electric (Plug-In)", count: 2 },
    ]);

    const result = await getEvMonthlyTrend("2024-02");

    expect(result).toEqual([{ month: "2024-01", BEV: 10, PHEV: 2, Hybrid: 4 }]);
    expect(cacheLifeMock).toHaveBeenCalledWith("max");
  });

  it("should measure the electrified share against every fuel type", async () => {
    queueSelect([
      { month: "2024-01", fuelType: "Electric", count: 20 },
      { month: "2024-01", fuelType: "Petrol", count: 80 },
    ]);

    const result = await getEvMarketShare("2024-02");

    expect(result).toEqual([
      { month: "2024-01", evCount: 20, totalCount: 100, evShare: 20 },
    ]);
  });

  it("should omit months with no electrified registrations", async () => {
    queueSelect([
      { month: "2024-01", fuelType: "Electric", count: 20 },
      { month: "2024-02", fuelType: "Petrol", count: 50 },
    ]);

    const result = await getEvMarketShare("2024-02");

    expect(result.map((entry) => entry.month)).toEqual(["2024-01"]);
  });

  it("should stop both series at the latest month", async () => {
    await getEvMonthlyTrend("2024-02");
    await getEvMarketShare("2024-02");

    expect(monthLimits()).toEqual([["2024-02"], ["2024-02"]]);
  });
});
