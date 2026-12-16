import {
  ease,
  makeLabel,
  monthLabel,
  musicTrack,
  raceDuration,
  raceTime,
  rowPositions,
} from "@web/remotion/race";
import { describe, expect, it } from "vitest";

describe("rolling race timing", () => {
  it("should hold the first month, then step through each month", () => {
    expect(raceDuration(119)).toBe(120 + 118 * 42 + 240);
    expect(raceTime(0, 3)).toEqual({ index: 0, progress: 0 });
    expect(raceTime(120 + 42 + 10, 3)).toEqual({ index: 1, progress: 0 });
    expect(raceTime(120 + 20, 3).progress).toBe(0);
    expect(raceTime(120 + 41, 3).progress).toBeCloseTo(1, 1);
    expect(raceTime(10_000, 3)).toEqual({ index: 2, progress: 0 });
  });

  it("should ease from 0 to 1 and clamp outside that range", () => {
    expect([ease(-1), ease(0.5), ease(2)]).toEqual([0, 0.5, 1]);
  });
});

describe("rolling race rows", () => {
  const first = [
    { make: "TOYOTA", count: 100 },
    { make: "BYD", count: 90 },
  ];
  const last = [
    { make: "BYD", count: 120 },
    { make: "TOYOTA", count: 110 },
  ];

  it("should keep the order before the swap and finish swapped", () => {
    const start = rowPositions(first, last, 0).rows;
    const end = rowPositions(first, last, 1).rows;
    expect([start.get("TOYOTA"), start.get("BYD")]).toEqual([0, 1]);
    expect([end.get("BYD"), end.get("TOYOTA")]).toEqual([0, 1]);
  });

  it("should place a make missing from one month below the top 10", () => {
    const { rows, count } = rowPositions(
      first,
      [...last, { make: "TESLA", count: 50 }],
      0,
    );
    expect(rows.get("TESLA")).toBe(2);
    expect(count(0, "TESLA")).toBe(0);
  });
});

describe("rolling race labels", () => {
  it("should write makes and months as MotorMetrics does", () => {
    expect(["MERCEDES BENZ", "BYD", "XPENG", "TOYOTA"].map(makeLabel)).toEqual([
      "Mercedes-Benz",
      "BYD",
      "XPeng",
      "Toyota",
    ]);
    expect(monthLabel("2026-10")).toBe("Oct 2026");
  });
});

describe("music rotation", () => {
  it("should move to the next track each month, across a year end", () => {
    const months = ["2026-10", "2026-11", "2026-12", "2027-01", "2027-02"];
    const tracks = months.map((month) => musicTrack(month, 0));
    expect(new Set(tracks).size).toBe(5);
    for (const track of tracks) expect(track).toBeGreaterThanOrEqual(1);
    for (const track of tracks) expect(track).toBeLessThanOrEqual(5);
    expect(musicTrack("2027-03", 0)).toBe(tracks[0]);
  });

  it("should keep two posts of one month on different tracks", () => {
    expect(musicTrack("2026-11", 2)).not.toBe(musicTrack("2026-11", 0));
  });
});
