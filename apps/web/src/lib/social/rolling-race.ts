import { db } from "@motormetrics/database/client";
import { cars } from "@motormetrics/database/schema";
import {
  manifestToLogos,
  readManifest,
} from "@motormetrics/logos/services/manifest";
import { slugify } from "@motormetrics/utils/slugify";
import {
  buildRace,
  type RaceFrame,
} from "@web/app/(main)/(dashboard)/cars/makes/components/race-data";
import { buildLogoMap } from "@web/queries/logos";
import {
  makeLabel,
  monthLabel,
  musicTrack,
  type RollingRaceProps,
} from "@web/remotion/race";
import { shiftMonth } from "@web/utils/dates/month-arithmetic";
import { gt, sum } from "drizzle-orm";

// Ten years of months, about 90 seconds at 60 fps: long enough to show a
// decade of overtakes, within the 3-minute Reels limit.
const window = 120;

function callout({ month, leaders, passes }: RaceFrame) {
  const rank = new Map(leaders.map((row, index) => [row.make, index]));
  const [pass] = passes.toSorted(
    (left, right) => (rank.get(left.make) ?? 99) - (rank.get(right.make) ?? 99),
  );
  const [first, second] = leaders;
  const { make, passed, gap } = pass ?? {
    make: first.make,
    passed: second.make,
    gap: first.count - second.count,
  };
  return {
    title: `${makeLabel(make)} ${pass ? "passes" : "leads"} ${makeLabel(passed)}`,
    detail: `${monthLabel(month)}   /   Gap of ${gap.toLocaleString("en-SG")} registrations`,
  };
}

export function rollingRaceProps(
  frames: RaceFrame[],
  logos: Record<string, string>,
): RollingRaceProps {
  const shown = frames.slice(-window);
  const makes = new Set(
    shown.flatMap((frame) => frame.leaders.map((row) => row.make)),
  );
  return {
    months: shown.map((frame) => ({
      month: frame.month,
      leaders: frame.leaders.map(({ make, count }) => ({ make, count })),
      callout: callout(frame),
    })),
    logos: Object.fromEntries(
      [...makes].map((make) => [make, logos[slugify(make)] ?? null]),
    ),
    peak: Math.max(...shown.map((frame) => frame.leaders[0].count)),
    music: musicTrack(shown.at(-1)?.month ?? "", 0),
  };
}

// Captions come from the same frames as the video, never from free text.
export function rollingRaceCaption({ months }: RollingRaceProps) {
  const last = months.at(-1);
  if (!last) throw new Error("The race has no months.");
  // Each frame totals the 12 months ending at its month, so the figures
  // quoted cover the 11 months before the last one and the last one itself.
  const first = shiftMonth(last.month, -11);
  const [leader, second] = last.leaders;
  const gap = (leader.count - second.count).toLocaleString("en-SG");
  return {
    title: `Top 10 makes, ${monthLabel(last.month)}`,
    body: `Singapore's top 10 car makes by new registrations over the past 12 months, ${monthLabel(first)} to ${monthLabel(last.month)}. ${makeLabel(leader.make)} leads ${makeLabel(second.make)} by ${gap} registrations.\n\nSource: LTA. Explore the full race on motormetrics.app.`,
    hashtags: ["Singapore", "SGCars", "MotorMetrics"],
  };
}

// Rolling 12-month top makes for every month with a full year behind it.
export async function loadRaceFrames() {
  const rows = await db
    .select({
      month: cars.month,
      make: cars.make,
      count: sum(cars.number).mapWith(Number),
    })
    .from(cars)
    .where(gt(cars.number, 0))
    .groupBy(cars.month, cars.make);
  const frames = buildRace(
    rows.map((row) => ({ ...row, count: row.count ?? 0 })),
  );
  if (frames.length < 2)
    throw new Error("Not enough registration months for a race.");
  return frames;
}

export async function loadRollingRace() {
  const [frames, manifest] = await Promise.all([
    loadRaceFrames(),
    // Read the manifest directly: a monthly job needs no cache entry.
    readManifest(),
  ]);
  const logos = buildLogoMap(manifest ? manifestToLogos(manifest) : []);
  return rollingRaceProps(frames, logos);
}
