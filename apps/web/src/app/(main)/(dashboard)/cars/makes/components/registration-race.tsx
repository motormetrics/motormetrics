"use client";

import { Button } from "@heroui/react";
import type { RaceFrame } from "@web/app/(main)/(dashboard)/cars/makes/components/race-data";
import { MakeAvatar } from "@web/components/shared/make-avatar";
import { formatMonthShortLabel as label } from "@web/utils/dates/format-month";
import { shiftMonth } from "@web/utils/dates/month-arithmetic";
import { useEffect, useState } from "react";

export function RegistrationRace({
  frames,
  badges,
}: {
  frames: RaceFrame[];
  badges: Record<string, string | null>;
}) {
  const last = frames.length - 1;
  const [index, setIndex] = useState(last);
  const [playing, setPlaying] = useState(false);
  const [filter, setFilter] = useState("");
  const frame = frames[index];
  const peak = Math.max(...frames.map((item) => item.leaders[0].count));
  function jump(next: number) {
    setPlaying(false);
    setIndex(next);
  }
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      setIndex(index + 1);
      if (index + 1 === last) setPlaying(false);
    }, 1100);
    return () => clearTimeout(timer);
  }, [index, last, playing]);
  const events = frames
    .flatMap(({ month, passes }, position) =>
      passes
        .filter(
          (pass) => !filter || pass.make === filter || pass.passed === filter,
        )
        .map((pass) => ({ ...pass, position, month })),
    )
    .reverse();
  return (
    <section
      aria-labelledby="race-title"
      id="registration-race"
      className="scroll-mt-24 space-y-5"
    >
      <div>
        <h2 className="font-semibold text-xl" id="race-title">
          Registration race
        </h2>
        <p className="text-muted text-sm">
          Top 10 makes by new registrations over the previous 12 months,
          including the selected month. All fuel types.
        </p>
      </div>
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <div className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <strong className="text-lg tabular-nums">
              {label(shiftMonth(frame.month, -11))} – {label(frame.month)}
            </strong>
            <div className="flex gap-1">
              <Button
                size="sm"
                variant="secondary"
                isDisabled={!index}
                onPress={() => jump(index - 1)}
              >
                Previous
              </Button>
              <Button
                size="sm"
                isDisabled={!last}
                onPress={() => {
                  if (index === last) setIndex(0);
                  setPlaying(!playing);
                }}
              >
                {playing ? "Pause" : "Play"}
              </Button>
              <Button
                size="sm"
                variant="secondary"
                isDisabled={index === last}
                onPress={() => jump(index + 1)}
              >
                Next
              </Button>
            </div>
          </div>
          <input
            className="w-full cursor-pointer accent-accent"
            type="range"
            min="0"
            max={last}
            value={index}
            aria-label="12-month period ending"
            aria-valuetext={label(frame.month)}
            onChange={(event) => jump(event.currentTarget.valueAsNumber)}
          />
          <ol
            className="relative overflow-hidden"
            style={{ height: frame.leaders.length * 44 }}
          >
            {frame.leaders.map(({ make, count, rank }, position) => (
              <li
                key={make}
                className="absolute inset-x-0 top-0 flex h-11 items-center gap-2 text-xs tabular-nums motion-safe:transition-transform motion-safe:duration-500 sm:text-sm"
                style={{ transform: `translateY(${position * 100}%)` }}
              >
                <span className="w-5 text-muted">{rank}</span>
                <MakeAvatar size="sm" logoUrl={badges[make]} make={make} />
                <span className="w-20 text-balance font-medium sm:w-36">
                  {make}
                </span>
                <span className="h-5 min-w-0 flex-1 rounded-sm bg-default">
                  <span
                    className="block h-full origin-left rounded-sm bg-accent motion-safe:transition-transform motion-safe:duration-500"
                    style={{ transform: `scaleX(${count / peak})` }}
                  />
                </span>
                <strong className="w-14 text-right">
                  {count.toLocaleString("en-SG")}
                </strong>
              </li>
            ))}
          </ol>
          <p className="text-muted text-sm">
            {frame.passes
              .map(
                (pass) =>
                  `${pass.make} passed ${pass.passed} by ${pass.gap.toLocaleString("en-SG")}`,
              )
              .join(" · ") || "No recorded overtakes this month."}
          </p>
        </div>
        <div className="min-w-0 space-y-3">
          <h3 className="font-semibold">Overtakes</h3>
          <select
            aria-label="Filter overtakes by make"
            className="w-full rounded-lg bg-default p-2 text-sm"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          >
            <option value="">All makes</option>
            {Object.keys(badges)
              .sort()
              .map((make) => (
                <option key={make}>{make}</option>
              ))}
          </select>
          <div className="max-h-72 overflow-y-auto lg:max-h-112">
            {events.length === 0 && (
              <p className="text-muted text-sm">No overtakes recorded.</p>
            )}
            {events.map(({ position, month, make, passed, gap }) => (
              <button
                key={JSON.stringify([month, make, passed])}
                type="button"
                aria-current={index === position}
                onClick={() => jump(position)}
                className="block w-full cursor-pointer rounded-lg p-3 text-left text-sm hover:bg-default aria-current:bg-accent-soft"
              >
                <span className="block text-muted text-xs">
                  {label(month)} · +{gap.toLocaleString("en-SG")}
                </span>
                {make} passes {passed}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
