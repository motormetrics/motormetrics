// Pure timing and layout for the rolling race, ported from social/scripts/mm60.py
// and mmmonth.py. Relative imports only: Remotion bundles this folder itself.

export type RaceMonth = {
  month: string;
  leaders: { make: string; count: number }[];
  callout: { title: string; detail: string };
};

// A type, not an interface: Remotion props must fit Record<string, unknown>.
export type RollingRaceProps = {
  months: RaceMonth[];
  logos: Record<string, string | null>;
  peak: number;
  // Which of the brand tracks in assets/music plays, from musicTrack().
  music: number;
};

export const fps = 60;

// The five brand tracks in assets/music (track-1.mp3 to track-5.mp3), taken
// in turn by the post's data month, so each month sounds different from the
// last. `offset` keeps the posts of one month on different tracks.
export const musicTracks = 5;

export function musicTrack(month: string, offset: number) {
  const [year, number] = month.split("-").map(Number);
  return ((year * 12 + number + offset) % musicTracks) + 1;
}
const intro = 120;
const step = 42;
const outro = 240;

// The Story holds the final frame for 6 seconds.
export const storyDuration = 6 * fps;

export function raceDuration(months: number) {
  return intro + Math.max(0, months - 1) * step + outro;
}

export function ease(value: number) {
  const x = Math.min(1, Math.max(0, value));
  return x * x * (3 - 2 * x);
}

// Which month is on screen, and how far it is through the move to the next.
export function raceTime(frame: number, months: number) {
  const position = Math.max(0, frame - intro);
  const last = months - 1;
  const index = Math.min(last, Math.floor(position / step));
  const progress = index < last ? ease(((position % step) - 20) / 22) : 0;
  return { index, progress };
}

// Fractional row of every make between two months. A pair swaps around the
// moment their counts cross, so overtakes read in the right order.
export function rowPositions(
  first: RaceMonth["leaders"],
  last: RaceMonth["leaders"],
  progress: number,
) {
  const makes = [...new Set([...first, ...last].map((row) => row.make))];
  const ranks = [first, last].map(
    (leaders) => new Map(leaders.map((row, index) => [row.make, index])),
  );
  const counts = [first, last].map(
    (leaders) => new Map(leaders.map((row) => [row.make, row.count])),
  );
  const rank = (side: number, make: string) => ranks[side].get(make) ?? 999;
  const count = (side: number, make: string) => counts[side].get(make) ?? 0;
  const rows = new Map<string, number>();
  for (const make of makes) {
    let row = 0;
    for (const other of makes) {
      if (other === make) continue;
      const before = Number(rank(0, other) < rank(0, make));
      const after = Number(rank(1, other) < rank(1, make));
      if (before === after) {
        row += before;
        continue;
      }
      const start = Math.abs(count(0, make) - count(0, other));
      const end = Math.abs(count(1, make) - count(1, other));
      const cross = Math.max(
        0.2,
        Math.min(0.8, start / Math.max(1, start + end)),
      );
      const swap = ease((progress - cross + 0.19) / 0.38);
      row += before * (1 - swap) + after * swap;
    }
    rows.set(make, row);
  }
  return { makes, rows, rank, count };
}

const acronyms = new Set(["BMW", "BYD", "GAC", "MG"]);

export function makeLabel(make: string) {
  if (acronyms.has(make)) return make;
  if (make === "XPENG") return "XPeng";
  return make
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
    .replaceAll(" ", "-");
}

const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

export function monthLabel(month: string) {
  const [year, number] = month.split("-");
  return `${months[Number(number) - 1]} ${year}`;
}
