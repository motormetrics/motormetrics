import {
  describeMakesThisYear,
  type MakesThisYear,
} from "@web/app/(main)/(dashboard)/cars/components/makes-this-year";
import { describe, expect, it, vi } from "vitest";

vi.mock("@web/queries/cars/dimension-stats", () => ({}));
vi.mock("@web/queries/cars/latest-month", () => ({}));

const makesThisYear: MakesThisYear = {
  month: "2026-11",
  makes: [
    { count: 6000, name: "MERCEDES BENZ", share: 60 },
    { count: 3000, name: "BMW", share: 30 },
    { count: 1000, name: "AUDI", share: 10 },
  ],
};

describe("describeMakesThisYear", () => {
  it("should set the leading make against the whole market", () => {
    expect(describeMakesThisYear(makesThisYear)).toBe(
      "Mercedes-Benz leads Singapore's new car registrations in 2026, with 6,000 of 10,000 to November. See all 3 makes, fuel types and vehicle types, from LTA data.",
    );
  });
});
