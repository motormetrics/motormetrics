// Simple motion for social posts. Every move is eased, lasts long enough
// to read, and settles without overshoot; text never fades without moving.
// Times are in seconds so a composition reads the same at any frame rate.
import type { CSSProperties, ReactNode } from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";

// A fast start that settles gently: arrivals read as deliberate.
const settle = Easing.bezier(0.16, 1, 0.3, 1);

// 0 before `start`, 1 after `start + duration`, eased in between.
export function progress(
  frame: number,
  fps: number,
  start: number,
  duration: number,
) {
  return interpolate(frame, [start * fps, (start + duration) * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: settle,
  });
}

// The value a counter shows at `amount` of the way: whole numbers only, so
// tabular figures tick without jitter.
export function counted(value: number, amount: number) {
  return Math.round(value * amount);
}

function useProgress(start: number, duration: number) {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return progress(frame, fps, start, duration);
}

// Rises into place from slightly below. Stagger siblings with `at`.
export function Rise({
  at = 0,
  duration = 0.6,
  distance = 48,
  style,
  children,
}: {
  at?: number;
  duration?: number;
  distance?: number;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const amount = useProgress(at, duration);
  return (
    <div
      style={{
        opacity: amount,
        translate: `0 ${(1 - amount) * distance}px`,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

// Counts up to `value` and holds. Render inside a numeric Text.
export function CountUp({
  value,
  at = 0,
  duration = 1.2,
}: {
  value: number;
  at?: number;
  duration?: number;
}) {
  const amount = useProgress(at, duration);
  return counted(value, amount).toLocaleString("en-SG");
}

// A bar that grows from the left to `share` (0 to 1) of its track.
export function Bar({
  share,
  at = 0,
  duration = 0.9,
  colour,
  track,
  height = 12,
}: {
  share: number;
  at?: number;
  duration?: number;
  colour: string;
  track: string;
  height?: number;
}) {
  const amount = useProgress(at, duration);
  return (
    <div style={{ height, borderRadius: height / 2, background: track }}>
      <div
        style={{
          height,
          borderRadius: height / 2,
          width: `${share * amount * 100}%`,
          background: colour,
        }}
      />
    </div>
  );
}

// Moves a scene up and out at `at`, as the next one rises in behind it.
export function Leave({
  at,
  duration = 0.5,
  children,
}: {
  at: number;
  duration?: number;
  children: ReactNode;
}) {
  const amount = useProgress(at, duration);
  return (
    <div
      style={{
        position: "absolute",
        inset: 0,
        opacity: 1 - amount,
        translate: `0 ${-amount * 96}px`,
      }}
    >
      {children}
    </div>
  );
}
