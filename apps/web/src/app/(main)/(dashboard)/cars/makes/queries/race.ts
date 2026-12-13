import { db } from "@motormetrics/database/client";
import { cars } from "@motormetrics/database/schema";
import { buildRace } from "@web/app/(main)/(dashboard)/cars/makes/components/race-data";
import { gt, sum } from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

export async function getRegistrationRace() {
  "use cache";
  cacheLife("max");
  cacheTag("cars:makes");
  const rows = await db
    .select({
      month: cars.month,
      make: cars.make,
      count: sum(cars.number).mapWith(Number),
    })
    .from(cars)
    .where(gt(cars.number, 0))
    .groupBy(cars.month, cars.make);
  return buildRace(rows.map((row) => ({ ...row, count: row.count ?? 0 })));
}
