import type { RaceFrame } from "@web/app/(main)/(dashboard)/cars/makes/components/race-data";
import {
  rollingRaceCaption,
  rollingRaceProps,
} from "@web/lib/social/rolling-race";
import { describe, expect, it, vi } from "vitest";

vi.mock("@motormetrics/database/client", () => ({ db: {} }));

const frame = (
  month: string,
  leaders: [string, number][],
  passes: RaceFrame["passes"] = [],
): RaceFrame => ({
  month,
  leaders: leaders.map(([make, count], index) => ({
    make,
    count,
    rank: index + 1,
  })),
  passes,
});

const frames = [
  frame("2026-09", [
    ["TOYOTA", 7000],
    ["BYD", 6900],
    ["TESLA", 5000],
  ]),
  frame(
    "2026-10",
    [
      ["BYD", 13908],
      ["TOYOTA", 6787],
      ["MERCEDES BENZ", 3619],
    ],
    [
      { make: "MERCEDES BENZ", passed: "TESLA", gap: 10 },
      { make: "BYD", passed: "TOYOTA", gap: 7121 },
    ],
  ),
];

describe("rolling race props", () => {
  const props = rollingRaceProps(frames, { byd: "https://logo/byd.png" });

  it("should call out the highest-ranked overtake, else the leader", () => {
    expect(props.months.map((month) => month.callout)).toEqual([
      {
        title: "Toyota leads BYD",
        detail: "Sep 2026   /   Gap of 100 registrations",
      },
      {
        title: "BYD passes Toyota",
        detail: "Oct 2026   /   Gap of 7,121 registrations",
      },
    ]);
  });

  it("should scale bars to the largest leader and list every logo", () => {
    expect(props.peak).toBe(13908);
    expect(props.logos).toEqual({
      TOYOTA: null,
      BYD: "https://logo/byd.png",
      TESLA: null,
      "MERCEDES BENZ": null,
    });
  });

  it("should write the caption from the same figures as the video", () => {
    expect(rollingRaceCaption(props)).toEqual({
      title: "Top 10 makes, Oct 2026",
      body: "Singapore's top 10 car makes by new registrations over the past 12 months, Nov 2025 to Oct 2026. BYD leads Toyota by 7,121 registrations.\n\nSource: LTA. Explore the full race on motormetrics.app.",
      hashtags: ["Singapore", "SGCars", "MotorMetrics"],
    });
  });
});
