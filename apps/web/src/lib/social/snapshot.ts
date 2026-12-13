import { createHash } from "node:crypto";
import { db } from "@motormetrics/database/client";
import { cars } from "@motormetrics/database/schema";
import { buildRace } from "@web/app/(main)/(dashboard)/cars/makes/components/race-data";
import { SocialError } from "@web/lib/social/validation";
import { and, gt, lte, sum } from "drizzle-orm";

// Capture the source rows once at creation. Subsequent caption edits and
// restored versions must continue to show the figures used for that artwork.
export async function registrationSnapshot(month: string) {
  const rows = await db
    .select({
      month: cars.month,
      make: cars.make,
      count: sum(cars.number).mapWith(Number),
    })
    .from(cars)
    .where(and(gt(cars.number, 0), lte(cars.month, month)))
    .groupBy(cars.month, cars.make)
    .orderBy(cars.month, cars.make);
  const counts = rows.map((row) => ({ ...row, count: row.count ?? 0 }));
  const current = buildRace(counts).at(-1);
  if (current?.month !== month)
    throw new SocialError(
      "This month needs 12 consecutive months of registration data. Choose another month or leave it blank.",
    );
  return {
    schemaVersion: 1,
    dataset: "car-registrations",
    calculationVersion: 1,
    month,
    leaders: current.leaders,
    counts,
    checksum: createHash("sha256").update(JSON.stringify(counts)).digest("hex"),
  };
}
