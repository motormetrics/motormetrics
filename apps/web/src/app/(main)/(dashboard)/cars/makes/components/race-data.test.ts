import { buildRace } from "@web/app/(main)/(dashboard)/cars/makes/components/race-data";
import { shiftMonth } from "@web/utils/dates/month-arithmetic";
import { describe, expect, it } from "vitest";

const rows = Array.from({ length: 12 }, (_, index) => ({
  month: shiftMonth("2024-01", index),
  make: "A",
  count: 1,
}));
describe("registration race", () => {
  it("rolls forward when new registrations arrive and drops the oldest month", () => {
    expect(buildRace(rows.slice(1))).toEqual([]);
    const frames = buildRace(
      [...rows, { month: "2025-01", make: "B", count: 12 }].reverse(),
    );
    expect(frames.map((frame) => frame.month)).toEqual(["2024-12", "2025-01"]);
    expect(frames[1].leaders).toEqual([
      { make: "B", count: 12, rank: 1 },
      { make: "A", count: 11, rank: 2 },
    ]);
    expect(frames[1].passes).toEqual([{ make: "B", passed: "A", gap: 1 }]);
  });
  it("reports the first strict lead after a tie", () => {
    const frames = buildRace([
      ...rows,
      { month: "2024-12", make: "B", count: 10 },
      { month: "2025-01", make: "B", count: 1 },
      { month: "2025-02", make: "B", count: 1 },
    ]);
    expect(frames[1].passes).toEqual([]);
    expect(frames[1].leaders.map((row) => row.rank)).toEqual([1, 1]);
    expect(frames[2].passes).toEqual([{ make: "B", passed: "A", gap: 2 }]);
  });
  it("never joins windows across missing months", () => {
    const frames = buildRace([
      ...rows,
      ...rows.map((row) => ({
        ...row,
        month: shiftMonth(row.month, 13),
        make: "B",
      })),
    ]);
    expect(frames.map((frame) => frame.month)).toEqual(["2024-12", "2026-01"]);
    expect(frames[1].passes).toEqual([]);
  });
});
