import { slugify } from "@motormetrics/utils/slugify";
import { RegistrationRace } from "@web/app/(main)/(dashboard)/cars/makes/components/registration-race";
import { getRegistrationRace } from "@web/app/(main)/(dashboard)/cars/makes/queries/race";
import { getCarLogoMap } from "@web/queries/logos";

export async function RaceSection() {
  const [frames, logos] = await Promise.all([
    getRegistrationRace(),
    getCarLogoMap(),
  ]);
  const latest = frames.at(-1);
  if (!latest) return null;
  const makes = new Set(
    frames.flatMap((frame) => frame.leaders.map((row) => row.make)),
  );
  const badges = Object.fromEntries(
    [...makes].map((make) => [make, logos[slugify(make)] ?? null]),
  );
  return (
    <RegistrationRace key={latest.month} frames={frames} badges={badges} />
  );
}
