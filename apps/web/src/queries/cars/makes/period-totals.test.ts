import {
  getMakeCrossTab,
  getMakeTotalsInRange,
  getMarketMonthlyTotals,
  getRegistrationCells,
} from "@web/queries/cars/makes/period-totals";
import {
  cacheLifeMock,
  cacheTagMock,
  monthLimits,
  queueSelect,
  resetDbMocks,
} from "@web/queries/test-utils";
import { describe, expect, it } from "vitest";

const row = (
  make: string,
  month: string,
  count: number,
  fuelType = "Petrol",
  vehicleType = "Hatchback",
) => ({ count, fuelType, make, month, vehicleType });

describe("make period totals", () => {
  beforeEach(() => {
    resetDbMocks();
  });

  describe("getRegistrationCells", () => {
    it("should return every make's cells up to the latest month", async () => {
      const rows = [
        row("BMW", "2024-02", 30),
        row("BMW", "2024-03", 40),
        row("BMW", "2024-03", 12, "Electric", "Sports Utility Vehicle"),
        row("TOYOTA", "2024-03", 120),
      ];
      queueSelect(rows);

      const result = await getRegistrationCells("2024-03");

      expect(result).toHaveLength(rows.length);
      expect(result).toEqual(expect.arrayContaining(rows));
      expect(monthLimits()).toEqual([["2024-03"]]);
      expect(cacheLifeMock).toHaveBeenCalledWith("max");
      expect(cacheTagMock).toHaveBeenCalledWith(
        "cars:makes",
        "cars:monthly-totals",
        "cars:annual",
      );
    });

    it("should drop cells with no registrations", async () => {
      queueSelect([
        row("BMW", "2024-03", 0, "Diesel"),
        row("BMW", "2024-03", 12),
      ]);

      await expect(getRegistrationCells("2024-03")).resolves.toEqual([
        row("BMW", "2024-03", 12),
      ]);
    });
  });

  describe("getMakeCrossTab", () => {
    it("should return only the make's cells, newest month first", async () => {
      queueSelect([
        row("BMW", "2024-02", 30),
        row("BMW", "2024-03", 40),
        row("TOYOTA", "2024-03", 120),
      ]);

      await expect(getMakeCrossTab("BMW", "2024-03")).resolves.toEqual([
        {
          count: 40,
          fuelType: "Petrol",
          month: "2024-03",
          vehicleType: "Hatchback",
        },
        {
          count: 30,
          fuelType: "Petrol",
          month: "2024-02",
          vehicleType: "Hatchback",
        },
      ]);
      expect(cacheTagMock).toHaveBeenCalledWith("cars:make:BMW", "cars:makes");
    });

    it("should match the make whatever its case", async () => {
      queueSelect([row("TOYOTA", "2024-03", 120)]);

      await expect(getMakeCrossTab("Toyota", "2024-03")).resolves.toHaveLength(
        1,
      );
    });
  });

  describe("getMakeTotalsInRange", () => {
    it("should total each make over the window, highest first", async () => {
      queueSelect([
        row("BMW", "2023-12", 999),
        row("BMW", "2024-01", 100),
        row("BMW", "2024-02", 50, "Electric"),
        row("LOTUS", "2024-04", 5),
        row("TOYOTA", "2024-02", 400),
      ]);

      await expect(
        getMakeTotalsInRange("2024-01", "2024-03", "2024-04"),
      ).resolves.toEqual([
        { count: 400, make: "TOYOTA" },
        { count: 150, make: "BMW" },
      ]);
    });

    it("should read up to the latest month, not the window's end", async () => {
      await getMakeTotalsInRange("2023-01", "2023-12", "2024-04");

      expect(monthLimits()).toEqual([["2024-04"]]);
    });
  });

  describe("getMarketMonthlyTotals", () => {
    it("should total all cars per month in the window, oldest first", async () => {
      queueSelect([
        row("BMW", "2024-02", 200),
        row("BMW", "2024-03", 1),
        row("TOYOTA", "2024-01", 3000),
        row("TOYOTA", "2024-02", 3000),
      ]);

      await expect(
        getMarketMonthlyTotals("2024-01", "2024-02", "2024-03"),
      ).resolves.toEqual([
        { month: "2024-01", total: 3000 },
        { month: "2024-02", total: 3200 },
      ]);
      expect(monthLimits()).toEqual([["2024-03"]]);
      expect(cacheTagMock).toHaveBeenCalledWith("cars:monthly-totals");
    });
  });
});
