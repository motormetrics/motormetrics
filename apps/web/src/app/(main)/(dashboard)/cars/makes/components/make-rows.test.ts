import {
  buildTotalsFromFuelRows,
  buildTotalsFromStats,
  finaliseRows,
  matchesFuelFilter,
  periodLabel,
  priorWindow,
  rollingMonths,
  selectElectricOnlyMakes,
  summariseLeaders,
} from "@web/app/(main)/(dashboard)/cars/makes/components/make-rows";
import { describe, expect, it } from "vitest";

const stats = [
  {
    make: "TOYOTA",
    count: 1000,
    share: 50,
    trend: [{ value: 60 }, { value: 40 }],
    yoyChange: 25,
  },
  {
    make: "BYD",
    count: 600,
    share: 30,
    trend: [{ value: 20 }, { value: 30 }],
    yoyChange: null,
  },
  {
    make: "SAAB",
    count: 0,
    share: 0,
    trend: [],
    yoyChange: null,
  },
];

describe("rollingMonths", () => {
  it("should return the twelve months ending at the given month, oldest first", () => {
    const months = rollingMonths("2025-03");

    expect(months).toHaveLength(12);
    expect(months[0]).toBe("2024-04");
    expect(months.at(-1)).toBe("2025-03");
  });
});

describe("periodLabel", () => {
  it("should name the single month for this month", () => {
    expect(periodLabel("2026-08", "month")).toBe("August 2026");
  });

  it("should drop the start year when the range sits within one year", () => {
    expect(periodLabel("2026-08", "ytd")).toBe("January to August 2026");
  });

  it("should keep both years when the range crosses one", () => {
    expect(periodLabel("2026-08", "12m")).toBe("September 2025 to August 2026");
  });
});

describe("priorWindow", () => {
  it("should compare each range with the same period a year earlier", () => {
    expect(priorWindow("2025-03", "month")).toEqual({
      end: "2024-03",
      start: "2024-03",
    });
    expect(priorWindow("2025-03", "ytd")).toEqual({
      end: "2024-03",
      start: "2024-01",
    });
    expect(priorWindow("2025-03", "12m")).toEqual({
      end: "2024-03",
      start: "2023-04",
    });
  });
});

describe("buildTotalsFromStats", () => {
  it("should use the year-to-date count for the ytd range", () => {
    const totals = buildTotalsFromStats(stats, "ytd", {});

    expect(totals[0]).toMatchObject({ count: 1000, make: "TOYOTA" });
  });

  it("should sum the rolling trend for the twelve-month range", () => {
    const totals = buildTotalsFromStats(stats, "12m", {});

    expect(totals[0].count).toBe(100);
    expect(totals[1].count).toBe(50);
  });

  it("should take the supplied per-month counts for the month range", () => {
    const totals = buildTotalsFromStats(stats, "month", { TOYOTA: 88 });

    expect(totals[0].count).toBe(88);
    // A make with no registrations that month falls to zero rather than
    // borrowing the last value of its trend.
    expect(totals[1].count).toBe(0);
  });

  it("should carry the year-on-year change through unchanged", () => {
    const totals = buildTotalsFromStats(stats, "ytd", {});

    expect(totals[0].yoyChange).toBe(25);
    expect(totals[1].yoyChange).toBeNull();
  });

  it("should measure the month range against the prior-period counts", () => {
    const totals = buildTotalsFromStats(
      stats,
      "month",
      { BYD: 30, TOYOTA: 88 },
      { BYD: 20, TOYOTA: 110 },
    );

    expect(totals[0].yoyChange).toBe(-20);
    expect(totals[1].yoyChange).toBe(50);
  });

  it("should measure the twelve-month range against the prior-period counts", () => {
    const totals = buildTotalsFromStats(stats, "12m", {}, { TOYOTA: 80 });

    expect(totals[0].yoyChange).toBe(25);
    // No prior-period registrations: no change rather than the ytd figure.
    expect(totals[1].yoyChange).toBeNull();
  });
});

describe("a make registered in the last 12 months but not this year", () => {
  const withTrendOnlyMake = [
    ...stats,
    {
      make: "LOTUS",
      count: 0,
      share: 0,
      trend: [{ value: 7 }],
      yoyChange: null,
    },
  ];

  it("should count towards the twelve-month range", () => {
    const rows = finaliseRows(
      buildTotalsFromStats(withTrendOnlyMake, "12m", {}),
    );

    expect(rows.map(({ count, make }) => [make, count])).toEqual([
      ["TOYOTA", 100],
      ["BYD", 50],
      ["LOTUS", 7],
    ]);
  });

  it("should leave the year-to-date and month ranges unchanged", () => {
    const monthCounts = { BYD: 30, TOYOTA: 40 };

    for (const range of ["ytd", "month"] as const) {
      expect(
        finaliseRows(
          buildTotalsFromStats(withTrendOnlyMake, range, monthCounts),
        ),
      ).toEqual(finaliseRows(buildTotalsFromStats(stats, range, monthCounts)));
    }
  });

  it("should leave the electric-only makes unchanged", () => {
    const electricByMake = new Map([["BYD", 600]]);

    expect(selectElectricOnlyMakes(withTrendOnlyMake, electricByMake)).toEqual(
      selectElectricOnlyMakes(stats, electricByMake),
    );
  });
});

describe("matchesFuelFilter", () => {
  it("should match only the exact LTA fuel type", () => {
    expect(matchesFuelFilter("Petrol", "Petrol")).toBe(true);
    expect(matchesFuelFilter("Petrol", "Petrol-Electric")).toBe(false);
    expect(matchesFuelFilter("Electric", "Electric")).toBe(true);
    expect(matchesFuelFilter("Petrol-Electric", "Petrol-Electric")).toBe(true);
    expect(
      matchesFuelFilter("Petrol-Electric", "Petrol-Electric (Plug-In)"),
    ).toBe(false);
  });
});

describe("buildTotalsFromFuelRows", () => {
  const isElectric = (fuelType: string) => fuelType === "Electric";
  const rows = [
    // Inside the prior-year comparison window (Jan–Feb 2024).
    { count: 10, fuelType: "Electric", make: "BYD", month: "2024-02" },
    // Later in 2024: outside that window, inside the rolling 12 months.
    { count: 7, fuelType: "Electric", make: "BYD", month: "2024-11" },
    { count: 20, fuelType: "Electric", make: "BYD", month: "2025-01" },
    { count: 30, fuelType: "Electric", make: "BYD", month: "2025-02" },
    // Returned by the same wildcard query but a different fuel type.
    {
      count: 99,
      fuelType: "Electric (Plug-In)",
      make: "BYD",
      month: "2025-02",
    },
    { count: 5, fuelType: "Electric", make: "TESLA", month: "2025-02" },
  ];

  it("should ignore rows whose fuel type only matched the sql wildcard", () => {
    const totals = buildTotalsFromFuelRows(rows, isElectric, "2025-02", "ytd");
    const byd = totals.find((item) => item.make === "BYD");

    expect(byd?.count).toBe(50);
  });

  it("should compute each range from the same rows", () => {
    const month = buildTotalsFromFuelRows(rows, isElectric, "2025-02", "month");
    const rolling = buildTotalsFromFuelRows(rows, isElectric, "2025-02", "12m");

    expect(month.find((item) => item.make === "BYD")?.count).toBe(30);
    expect(rolling.find((item) => item.make === "BYD")?.count).toBe(57);
  });

  it("should align the trend to the twelve months ending at the latest month", () => {
    const [byd] = buildTotalsFromFuelRows(rows, isElectric, "2025-02", "ytd");

    expect(byd.trend).toHaveLength(12);
    expect(byd.trend.at(-1)).toBe(30);
    expect(byd.trend.at(-2)).toBe(20);
  });

  it("should compare against the same months a year earlier, not the whole year", () => {
    const totals = buildTotalsFromFuelRows(rows, isElectric, "2025-02", "ytd");

    // Jan–Feb 2025 is 50 against Jan–Feb 2024 of 10. Counting all of 2024
    // would fold in the November 7 and understate this as +194%.
    expect(totals.find((item) => item.make === "BYD")?.yoyChange).toBe(400);
  });

  it("should measure the month and twelve-month ranges against a year earlier", () => {
    const month = buildTotalsFromFuelRows(rows, isElectric, "2025-02", "month");
    const rolling = buildTotalsFromFuelRows(rows, isElectric, "2025-02", "12m");

    // February 2025 is 30 against February 2024 of 10.
    expect(month.find((item) => item.make === "BYD")?.yoyChange).toBe(200);
    // March 2024 to February 2025 is 57 against March 2023 to February 2024
    // of 10.
    expect(rolling.find((item) => item.make === "BYD")?.yoyChange).toBe(470);
  });

  it("should report no change when the make has no prior-year registrations", () => {
    const totals = buildTotalsFromFuelRows(rows, isElectric, "2025-02", "ytd");

    expect(totals.find((item) => item.make === "TESLA")?.yoyChange).toBeNull();
  });
});

describe("finaliseRows", () => {
  const totals = [
    { count: 200, make: "BYD", trend: [], yoyChange: 5 },
    { count: 800, make: "TOYOTA", trend: [], yoyChange: null },
    { count: 0, make: "SAAB", trend: [], yoyChange: null },
  ];

  it("should rank by count and drop makes with nothing registered", () => {
    const rows = finaliseRows(totals);

    expect(rows.map((row) => row.make)).toEqual(["TOYOTA", "BYD"]);
    expect(rows.map((row) => row.rank)).toEqual([1, 2]);
  });

  it("should share each make out of the visible total", () => {
    const rows = finaliseRows(totals);

    expect(rows[0].share).toBe(80);
    expect(rows[1].share).toBe(20);
  });

  it("should attach a logo url by slug when one exists", () => {
    const rows = finaliseRows(totals, { toyota: "https://x/toyota.png" });

    expect(rows[0].logoUrl).toBe("https://x/toyota.png");
    expect(rows[1].logoUrl).toBeNull();
  });
});

describe("selectElectricOnlyMakes", () => {
  it("should keep only makes whose whole year is battery-electric", () => {
    const summary = selectElectricOnlyMakes(
      stats,
      new Map([
        ["TOYOTA", 400],
        ["BYD", 600],
      ]),
    );

    expect(summary.makes.map((make) => make.make)).toEqual(["BYD"]);
  });

  it("should report their combined share of all registrations", () => {
    const summary = selectElectricOnlyMakes(stats, new Map([["BYD", 600]]));

    expect(summary.sharePercent).toBeCloseTo(37.5);
  });

  it("should report a zero share when no make is electric-only", () => {
    const summary = selectElectricOnlyMakes(stats, new Map());

    expect(summary.makes).toEqual([]);
    expect(summary.sharePercent).toBe(0);
  });
});

describe("summariseLeaders", () => {
  const leaders = [
    { count: 7340, make: "BMW" },
    { count: 6120, make: "Mercedes-Benz" },
    { count: 3100, make: "Audi" },
    { count: 900, make: "Porsche" },
  ];

  it("should name the leader and the two makes behind it", () => {
    expect(summariseLeaders(leaders, "2026-08", "ytd")).toBe(
      "From January to August 2026, BMW led with 7,340 registrations, ahead of Mercedes-Benz (6,120) and Audi (3,100).",
    );
  });

  it("should open on the single month for the month range", () => {
    expect(summariseLeaders(leaders.slice(0, 2), "2026-08", "month")).toBe(
      "In August 2026, BMW led with 7,340 registrations, ahead of Mercedes-Benz (6,120).",
    );
  });

  it("should name the fuel filter when one is active", () => {
    expect(
      summariseLeaders(leaders.slice(0, 1), "2026-08", "12m", "Electric"),
    ).toBe(
      "From September 2025 to August 2026, BMW led with 7,340 electric registrations.",
    );
  });

  it("should return undefined without rows or a latest month", () => {
    expect(summariseLeaders([], "2026-08", "ytd")).toBeUndefined();
    expect(summariseLeaders(leaders, null, "ytd")).toBeUndefined();
  });
});
