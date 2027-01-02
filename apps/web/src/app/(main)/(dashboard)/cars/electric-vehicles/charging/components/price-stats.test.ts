import {
  deriveChargingStats,
  formatPerKwh,
} from "@web/app/(main)/(dashboard)/cars/electric-vehicles/charging/components/price-stats";
import { connector } from "@web/queries/ev-charging/fixtures";

describe("deriveChargingStats", () => {
  it("should count connectors and locations and take the median rate", () => {
    const stats = deriveChargingStats([
      connector({ operator: "Op A", connectors: 4 }),
      connector({
        locationId: "L2",
        operator: "Op A",
        powerRating: "DC",
        price: 0.5,
      }),
      connector({
        locationId: "L3",
        operator: "Op B",
        price: 0.9,
      }),
    ]);

    expect(stats).toEqual({
      connectors: 6,
      locations: 3,
      medianPerKwh: 0.7,
    });
  });

  it("should ignore hourly tariffs and return no median without prices", () => {
    const stats = deriveChargingStats([
      connector({ price: 2, priceType: "$/h" }),
    ]);

    expect(stats.medianPerKwh).toBeNull();
  });

  it("should average the two middle values for an even count", () => {
    const stats = deriveChargingStats([
      connector({ price: 0.4 }),
      connector({ locationId: "L2", price: 0.8 }),
    ]);

    expect(stats.medianPerKwh).toBeCloseTo(0.6);
  });
});

describe("formatPerKwh", () => {
  it("should format to two decimals and handle missing prices", () => {
    expect(formatPerKwh(0.4)).toBe("$0.40/kWh");
    expect(formatPerKwh(null)).toBe("not advertised");
  });
});
