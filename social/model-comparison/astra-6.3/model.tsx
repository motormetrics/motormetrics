import React from "react";
import {
  AbsoluteFill,
  Sequence,
  Easing,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { loadFont } from "@remotion/fonts";
import data from "./data.json";

loadFont({
  family: "Geist",
  url: staticFile("Geist-Medium.ttf"),
  weight: "500",
});
loadFont({
  family: "Geist",
  url: staticFile("Geist-SemiBold.ttf"),
  weight: "600",
});
loadFont({
  family: "Geist",
  url: staticFile("Geist-Bold.ttf"),
  weight: "700",
});
loadFont({
  family: "Geist",
  url: staticFile("Geist-ExtraBold.ttf"),
  weight: "800",
});

const C = {
  ink: "#062F5C",
  blue: "#0961BB",
  light: "#8DBBF0",
  muted: "#486985",
  white: "#FFFFFF",
  paper: "#F3F6F9",
  rule: "#DCE6EF",
  track: "#E6EDF4",
  toyota: "#C44426",
  toyotaLight: "#FF9974",
  toyotaDark: "#8E2E19",
};

const FONT = "Geist, sans-serif";

type Make = "BYD" | "TOYOTA";

const months = data.months;
const overtake = data.overtakes.find(
  (item) => item.make === "BYD" && item.passed === "TOYOTA",
)!;
const crossing = months.findIndex((m) => m.month === overtake.month);
const latest = months.findIndex((m) => m.month === data.latestMonth);

const value = (index: number, make: Make) =>
  months[index].top.find((item) => item.make === make)!.rolling12;

const maximum = Math.max(
  ...months.flatMap((_, index) => [
    value(index, "BYD"),
    value(index, "TOYOTA"),
  ]),
);

const format = (n: number) => n.toLocaleString("en-GB");

const monthNames = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const dateLabel = (index: number) => {
  const [year, month] = months[index].month.split("-");
  return `${monthNames[Number(month) - 1]} ${year}`;
};

const makeColour = (make: Make) => (make === "BYD" ? C.blue : C.toyota);
const makeLabel = (make: Make) => (make === "BYD" ? "BYD" : "Toyota");

const clamp = {
  extrapolateLeft: "clamp" as const,
  extrapolateRight: "clamp" as const,
};

const scenes = [
  { index: 0, duration: 90, travel: 0 },
  { index: crossing - 1, duration: 86, travel: 18 },
  { index: crossing, duration: 94, travel: 13 },
  { index: latest, duration: 116, travel: 26 },
];

export const durationInFrames: number = scenes.reduce(
  (total, scene) => total + scene.duration,
  0,
);

const canvas: React.CSSProperties = {
  fontFamily: FONT,
  fontWeight: 500,
  color: C.ink,
  backgroundColor: C.white,
  fontVariantNumeric: "tabular-nums",
  overflow: "hidden",
};

const position = (
  left: number,
  top: number,
  width?: number,
): React.CSSProperties => ({
  position: "absolute",
  left,
  top,
  width,
});

const Wordmark: React.FC<{ size?: number }> = ({ size = 46 }) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: size * 0.22,
      fontWeight: 800,
      fontSize: size,
      lineHeight: 1,
      letterSpacing: -size * 0.055,
      whiteSpace: "nowrap",
    }}
  >
    <svg
      width={size * 1.17}
      height={size}
      viewBox="0 0 56 48"
      fill="none"
    >
      <path d="M0 43L10 21H21L11 43Z" fill={C.light} />
      <path d="M15 43L30 10H41L26 43Z" fill={C.blue} />
      <path d="M30 43L48 3H56L56 10L41 43Z" fill={C.ink} />
    </svg>
    <div>
      <span style={{ color: C.ink }}>Motor</span>
      <span style={{ color: C.blue }}>Metrics</span>
    </div>
  </div>
);

const Header: React.FC<{
  left: number;
  top: number;
  width: number;
  compact?: boolean;
}> = ({ left, top, width, compact = false }) => (
  <div style={position(left, top, width)}>
    <div
      style={{
        height: 57,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
      }}
    >
      <Wordmark size={compact ? 44 : 46} />
      <div
        style={{
          color: C.muted,
          fontWeight: 600,
          fontSize: compact ? 31 : 32,
          letterSpacing: -1,
          whiteSpace: "nowrap",
        }}
      >
        motormetrics.app
      </div>
    </div>
    <div
      style={{
        marginTop: 23,
        height: 2,
        backgroundColor: C.rule,
      }}
    />
  </div>
);

const Eyebrow: React.FC<{
  left: number;
  top: number;
  size?: number;
}> = ({ left, top, size = 31 }) => (
  <div
    style={{
      ...position(left, top),
      display: "flex",
      alignItems: "center",
      gap: 20,
      fontWeight: 700,
      fontSize: size,
      letterSpacing: 1.25,
      lineHeight: 1.2,
      whiteSpace: "nowrap",
    }}
  >
    <span style={{ color: C.blue }}>SINGAPORE</span>
    <svg width="15" height="29" viewBox="0 0 15 29">
      <path d="M12 1L3 28" stroke={C.light} strokeWidth="4" />
    </svg>
    <span style={{ color: C.muted }}>NEW CAR REGISTRATIONS</span>
  </div>
);

const Footer: React.FC<{
  left: number;
  top: number;
  width: number;
  rule?: boolean;
}> = ({ left, top, width, rule = true }) => (
  <div style={position(left, top, width)}>
    {rule && (
      <div
        style={{
          height: 2,
          backgroundColor: C.rule,
          marginBottom: 26,
        }}
      />
    )}
    <div
      style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        fontSize: 33,
        lineHeight: 1.2,
        color: C.muted,
        fontWeight: 600,
        letterSpacing: -0.65,
        whiteSpace: "nowrap",
      }}
    >
      <span>Source: LTA</span>
      <span>@motormetricsapp</span>
    </div>
  </div>
);

const Calendar: React.FC<{ size: number }> = ({ size }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 48 48"
    fill="none"
    stroke={C.blue}
    strokeWidth="3.6"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <rect x="5" y="9" width="38" height="34" rx="6" />
    <path d="M5 19H43M15 5V13M33 5V13" />
    <path d="M15 27H19M28 27H32M15 34H19M28 34H32" />
  </svg>
);

const DateLine: React.FC<{
  index: number;
  left: number;
  top: number;
  size: number;
  opacity?: number;
  shift?: number;
}> = ({ index, left, top, size, opacity = 1, shift = 0 }) => (
  <div
    style={{
      ...position(left, top),
      display: "flex",
      alignItems: "center",
      gap: 17,
      fontSize: size,
      lineHeight: 1.2,
      letterSpacing: -size * 0.032,
      whiteSpace: "nowrap",
    }}
  >
    <Calendar size={size * 1.04} />
    <span style={{ color: C.muted, fontWeight: 500 }}>12 months to</span>
    <span
      style={{
        display: "inline-block",
        color: C.ink,
        fontWeight: 700,
        opacity,
        transform: `translateY(${shift}px)`,
      }}
    >
      {dateLabel(index)}
    </span>
  </div>
);

const Wheel: React.FC<{
  x: number;
  rotation: number;
}> = ({ x, rotation }) => (
  <g transform={`translate(${x} 101)`}>
    <circle r="27" fill={C.ink} />
    <circle r="21" fill={C.muted} />
    <circle r="17.5" fill={C.paper} />
    <circle r="14" fill={C.ink} />
    <g transform={`rotate(${rotation})`}>
      {Array.from({ length: 5 }, (_, i) => (
        <path
          key={i}
          d="M-2.8 -15.5L2.8 -15.5L4 -7L1.5 -2L-1.5 -2L-4 -7Z"
          transform={`rotate(${i * 72})`}
          fill={C.paper}
        />
      ))}
    </g>
    <circle r="5.5" fill={C.muted} />
    <circle r="2.7" fill={C.white} />
  </g>
);

/**
 * Original vector silhouettes. The two makes have distinct body profiles,
 * while the wheels, glazing and detailing share one illustration style.
 */
const Car: React.FC<{
  make: Make;
  width: number;
  id: string;
  rotation?: number;
}> = ({ make, width, id, rotation = 0 }) => {
  const sedan = make === "BYD";
  const colour = makeColour(make);
  const highlight = sedan ? C.light : C.toyotaLight;
  const shadow = sedan ? C.ink : C.toyotaDark;

  const body = sedan
    ? `M3 90
       L7 65Q8 59 19 56L59 49
       Q83 27 112 20Q145 12 177 19
       Q200 23 236 48L278 55
       Q303 60 312 73L319 88L318 99
       Q310 106 290 108L284 108
       Q286 73 258 72Q228 71 229 108
       L91 108Q92 72 62 72Q32 72 33 107
       L14 104Q3 102 3 90Z`
    : `M3 91L6 51L15 29
       Q18 20 29 19L71 12
       Q121 5 170 12Q190 15 202 27
       L229 49L277 55Q299 58 308 69
       L317 83L319 99L308 107L286 110
       Q287 72 258 71Q228 71 228 110
       L92 110Q93 71 62 71Q31 71 32 109
       L13 106Q3 103 3 91Z`;

  const glass = sedan
    ? `M72 49Q92 30 116 26
       Q145 20 174 26Q192 30 221 49
       L189 52L96 53Z`
    : `M25 47L32 26L74 19
       Q124 13 165 19Q182 20 194 31
       L216 49L183 51L46 51Z`;

  return (
    <svg
      width={width}
      height={width * 0.4}
      viewBox="0 0 320 128"
      style={{ display: "block", overflow: "visible" }}
    >
      <defs>
        <linearGradient id={`${id}-paint`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={highlight} />
          <stop offset="39%" stopColor={colour} />
          <stop offset="74%" stopColor={colour} />
          <stop offset="100%" stopColor={shadow} />
        </linearGradient>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={C.muted} />
          <stop offset="100%" stopColor={C.ink} />
        </linearGradient>
        <clipPath id={`${id}-windows`}>
          <path d={glass} />
        </clipPath>
      </defs>

      <ellipse cx="161" cy="124" rx="151" ry="3.5" fill={C.ink} opacity="0.1" />

      <path
        d="M12 91L305 89L304 105L274 113H39L14 106Z"
        fill={C.ink}
      />

      <path
        d={body}
        fill={`url(#${id}-paint)`}
        stroke={shadow}
        strokeWidth="1.9"
        strokeLinejoin="round"
      />

      {!sedan && (
        <>
          <path
            d="M39 16L72 9Q115 4 163 10"
            fill="none"
            stroke={C.ink}
            strokeWidth="3.5"
            strokeLinecap="round"
          />
          <path
            d="M17 28L4 26L6 21L29 19"
            fill={shadow}
          />
        </>
      )}

      <path
        d={glass}
        fill={`url(#${id}-glass)`}
        stroke={shadow}
        strokeWidth="2"
        strokeLinejoin="round"
      />

      <g clipPath={`url(#${id}-windows)`}>
        <path
          d="M60 8L90 8L62 64H32Z
             M141 3L166 3L141 63H116Z
             M174 3L181 3L156 63H149Z"
          fill={C.light}
          opacity="0.3"
        />
      </g>

      <path
        d={
          sedan
            ? "M143 23L137 53M91 39L100 53"
            : "M128 16L129 52M66 20L67 52"
        }
        stroke={C.ink}
        strokeWidth="5.5"
      />

      <path
        d={
          sedan
            ? "M70 51Q126 57 225 50"
            : "M24 49Q128 55 220 50"
        }
        stroke={C.white}
        strokeWidth="1.7"
        opacity="0.8"
        fill="none"
      />

      <path
        d="M13 63Q137 69 244 59L283 60"
        fill="none"
        stroke={highlight}
        strokeWidth="3.4"
        strokeLinecap="round"
        opacity="0.95"
      />

      <path
        d="M94 58L95 88L101 101
           M144 58L143 99
           M215 55L218 78L210 101"
        fill="none"
        stroke={shadow}
        strokeWidth="1.5"
        opacity="0.65"
      />

      <path
        d="M92 97L207 94L223 90L216 103L94 104Z"
        fill={shadow}
        opacity="0.55"
      />
      <path
        d="M103 96L207 94"
        stroke={highlight}
        strokeWidth="1.7"
        strokeLinecap="round"
      />

      <path
        d="M105 65H118M157 63H170"
        stroke={shadow}
        strokeWidth="3.7"
        strokeLinecap="round"
      />
      <path
        d="M105 64H117M157 62H169"
        stroke={C.white}
        strokeWidth="1.25"
        opacity="0.8"
        strokeLinecap="round"
      />

      <path
        d="M199 49L208 46L218 50L216 56L201 55Z"
        fill={shadow}
      />
      <path d="M201 49L209 47L216 50H202Z" fill={highlight} />

      <path
        d={
          sedan
            ? "M7 64L34 61L44 67L18 71L6 69Z"
            : "M7 55L20 53L33 59L21 67L6 67Z"
        }
        fill={shadow}
      />
      <path
        d="M8 64L26 63"
        stroke={C.white}
        strokeWidth="2"
        opacity="0.85"
      />

      <path
        d="M270 61L297 65L308 75L288 72Z"
        fill={C.white}
        stroke={shadow}
        strokeWidth="1.2"
      />
      <path
        d="M282 65L298 69"
        stroke={C.light}
        strokeWidth="2"
        strokeLinecap="round"
      />
      <path
        d="M296 83L315 82L316 95L295 98L289 94Z"
        fill={shadow}
      />
      <path
        d="M298 90L313 88"
        stroke={C.white}
        strokeWidth="2.2"
        strokeLinecap="round"
        opacity="0.8"
      />

      <path
        d="M31 104Q30 72 62 70Q94 72 93 105
           M227 105Q226 72 258 70Q290 72 288 105"
        stroke={shadow}
        strokeWidth="4"
        fill="none"
      />

      <Wheel x={62} rotation={rotation} />
      <Wheel x={258} rotation={rotation} />
    </svg>
  );
};

const RaceTrack: React.FC<{
  make: Make;
  width: number;
  fraction: number;
  carWidth: number;
  thickness: number;
  id: string;
  motion?: number;
  energy?: number;
}> = ({
  make,
  width,
  fraction,
  carWidth,
  thickness,
  id,
  motion = 0,
  energy = 0,
}) => {
  const filled = width * fraction;
  const carHeight = carWidth * 0.4;
  const carLeft = filled - carWidth;
  const colour = makeColour(make);
  const dash = thickness * 1.06;

  return (
    <div
      style={{
        position: "relative",
        width,
        height: carHeight + thickness,
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: carHeight,
          width,
          height: thickness,
          borderRadius: 5,
          background: C.track,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: filled,
            height: thickness,
            backgroundColor: colour,
            overflow: "hidden",
          }}
        >
          <svg width={width} height={thickness}>
            <line
              x1={0}
              x2={width + dash * 2}
              y1={thickness / 2}
              y2={thickness / 2}
              stroke={C.white}
              strokeWidth={Math.max(3, thickness * 0.1)}
              strokeOpacity={0.78}
              strokeDasharray={`${dash} ${dash * 0.75}`}
              strokeDashoffset={motion % (dash * 1.75)}
            />
          </svg>
        </div>
      </div>

      {energy > 0 && carLeft > 30 && (
        <svg
          width={Math.min(carLeft - 4, 155)}
          height={carHeight}
          style={{
            position: "absolute",
            right: width - carLeft + 5,
            top: 0,
            opacity: energy * 0.6,
          }}
          viewBox="0 0 155 120"
          preserveAspectRatio="none"
        >
          <path
            d="M85 53H153M20 72H140M62 91H152"
            fill="none"
            stroke={colour}
            strokeWidth="4"
            strokeLinecap="round"
          />
        </svg>
      )}

      <div
        style={{
          position: "absolute",
          left: carLeft,
          top: 0,
          width: carWidth,
          height: carHeight,
        }}
      >
        <Car
          make={make}
          width={carWidth}
          id={id}
          rotation={motion * 2.1}
        />
      </div>
    </div>
  );
};

const headline = (scene: number): React.ReactNode[] => {
  switch (scene) {
    case 0:
      return [
        <>When did <span style={{ color: C.blue }}>BYD</span></>,
        <>overtake Toyota?</>,
      ];
    case 1:
      return [
        <><span style={{ color: C.toyota }}>Toyota’s</span> lead</>,
        <>narrows</>,
      ];
    case 2:
      return [
        <><span style={{ color: C.blue }}>BYD</span> takes</>,
        <>the lead</>,
      ];
    default:
      return [
        <><span style={{ color: C.blue }}>BYD</span> pulls away</>,
        <>from Toyota</>,
      ];
  }
};

const VideoRow: React.FC<{
  make: Make;
  top: number;
  index: number;
  fraction: number;
  opacity: number;
  shift: number;
  motion: number;
  energy: number;
  id: string;
}> = ({
  make,
  top,
  index,
  fraction,
  opacity,
  shift,
  motion,
  energy,
  id,
}) => (
  <div style={position(80, top, 860)}>
    <div
      style={{
        height: 100,
        display: "flex",
        alignItems: "baseline",
        justifyContent: "space-between",
        whiteSpace: "nowrap",
      }}
    >
      <div
        style={{
          fontSize: 67,
          lineHeight: 1.1,
          fontWeight: 700,
          letterSpacing: -3.1,
          color: makeColour(make),
        }}
      >
        {makeLabel(make)}
      </div>
      <div
        style={{
          fontSize: 82,
          fontWeight: 800,
          lineHeight: 1.1,
          letterSpacing: -4.1,
          color: C.ink,
          opacity,
          transform: `translateY(${shift}px)`,
        }}
      >
        {format(value(index, make))}
      </div>
    </div>
    <div style={{ marginTop: 5 }}>
      <RaceTrack
        make={make}
        width={860}
        fraction={fraction}
        carWidth={309}
        thickness={34}
        id={id}
        motion={motion}
        energy={energy}
      />
    </div>
  </div>
);

const RaceScene: React.FC<{
  sceneNumber: number;
  startFrame: number;
}> = ({ sceneNumber, startFrame }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const scene = scenes[sceneNumber];
  const previous = scenes[Math.max(0, sceneNumber - 1)].index;
  const current = scene.index;
  const first = sceneNumber === 0;
  const last = sceneNumber === scenes.length - 1;
  const globalFrame = startFrame + frame;

  const entrance = first
    ? 1
    : spring({
        frame,
        fps,
        config: {
          damping: 20,
          stiffness: 165,
          mass: 0.85,
          overshootClamping: true,
        },
      });

  const exit = last
    ? 1
    : interpolate(
        frame,
        [scene.duration - 7, scene.duration - 1],
        [1, 0],
        clamp,
      );

  const titleOpacity = first
    ? exit
    : interpolate(frame, [0, 7], [0, 1], clamp) * exit;

  const numberEntrance = first
    ? 1
    : interpolate(
        frame,
        [Math.max(0, scene.travel - 7), scene.travel + 2],
        [0, 1],
        clamp,
      );

  const numberOpacity = numberEntrance * exit;

  const progress = first
    ? 1
    : interpolate(frame, [0, scene.travel], [0, 1], {
        ...clamp,
        easing: Easing.bezier(0.36, 0, 0.18, 1),
      });

  const energy = first ? 0 : Math.sin(progress * Math.PI);

  // The cars follow the intervening monthly observations. Only actual
  // checkpoint totals are typeset, never interpolated registration counts.
  const trackFraction = (make: Make) => {
    if (first || previous === current) {
      return value(current, make) / maximum;
    }
    const cursor = previous + (current - previous) * progress;
    const lower = Math.max(previous, Math.floor(cursor));
    const upper = Math.min(current, lower + 1);
    const mix = cursor - lower;
    return (
      (value(lower, make) * (1 - mix) + value(upper, make) * mix) /
      maximum
    );
  };

  const lines = headline(sceneNumber);

  return (
    <AbsoluteFill>
      <div
        style={{
          ...position(76, 365, 930),
          fontSize: 103,
          fontWeight: 800,
          lineHeight: 1.015,
          letterSpacing: -5.1,
          opacity: titleOpacity,
          transform: `translateY(${(1 - entrance) * 32 - (1 - exit) * 14}px)`,
        }}
      >
        {lines.map((line, i) => (
          <div key={i} style={{ whiteSpace: "nowrap" }}>
            {line}
          </div>
        ))}
      </div>

      <DateLine
        index={current}
        left={80}
        top={639}
        size={46}
        opacity={numberOpacity}
        shift={(1 - numberEntrance) * 13 - (1 - exit) * 8}
      />

      <VideoRow
        make="BYD"
        top={781}
        index={current}
        fraction={trackFraction("BYD")}
        opacity={numberOpacity}
        shift={(1 - numberEntrance) * 17 - (1 - exit) * 10}
        motion={globalFrame * 3.4}
        energy={energy}
        id={`reel-byd-${sceneNumber}`}
      />

      <VideoRow
        make="TOYOTA"
        top={1114}
        index={current}
        fraction={trackFraction("TOYOTA")}
        opacity={numberOpacity}
        shift={(1 - numberEntrance) * 17 - (1 - exit) * 10}
        motion={globalFrame * 3.4}
        energy={energy}
        id={`reel-toyota-${sceneNumber}`}
      />
    </AbsoluteFill>
  );
};

export const Video: React.FC = () => {
  const frame = useCurrentFrame();

  return (
    <AbsoluteFill style={canvas}>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          height: 12,
          width: 1080,
          backgroundColor: C.paper,
        }}
      >
        <div
          style={{
            width: interpolate(
              frame,
              [0, durationInFrames - 1],
              [0, 1080],
              clamp,
            ),
            height: "100%",
            backgroundColor: C.blue,
          }}
        />
      </div>

      <Header left={80} top={166} width={860} />
      <Eyebrow left={80} top={294} />

      {scenes.map((scene, index) => {
        const from = scenes
          .slice(0, index)
          .reduce((total, item) => total + item.duration, 0);

        return (
          <Sequence
            key={scene.index}
            from={from}
            durationInFrames={scene.duration}
            name={dateLabel(scene.index)}
          >
            <RaceScene sceneNumber={index} startFrame={from} />
          </Sequence>
        );
      })}

      <Footer left={80} top={1475} width={860} />
    </AbsoluteFill>
  );
};

const StillRow: React.FC<{
  make: Make;
  top: number;
}> = ({ make, top }) => {
  const total = value(latest, make);

  return (
    <div style={position(68, top, 944)}>
      <div style={position(0, 5, 282)}>
        <div
          style={{
            color: makeColour(make),
            fontWeight: 700,
            fontSize: 46,
            lineHeight: 1.05,
            letterSpacing: -1.8,
          }}
        >
          {makeLabel(make)}
        </div>
        <div
          style={{
            fontSize: 70,
            lineHeight: 1.12,
            fontWeight: 800,
            letterSpacing: -3.8,
            marginTop: 5,
            whiteSpace: "nowrap",
          }}
        >
          {format(total)}
        </div>
      </div>
      <div style={position(292, 0, 652)}>
        <RaceTrack
          make={make}
          width={652}
          fraction={total / maximum}
          carWidth={268}
          thickness={29}
          id={`still-${make}`}
        />
      </div>
    </div>
  );
};

const ComparisonRow: React.FC<{
  index: number;
  top: number;
}> = ({ index, top }) => {
  const byd = value(index, "BYD");
  const toyota = value(index, "TOYOTA");

  return (
    <div
      style={{
        ...position(68, top, 944),
        display: "grid",
        gridTemplateColumns: "400px 272px 272px",
        alignItems: "center",
        fontSize: 45,
        lineHeight: 1.1,
        letterSpacing: -1.55,
        whiteSpace: "nowrap",
      }}
    >
      <div style={{ fontWeight: 600 }}>{dateLabel(index)}</div>
      <div
        style={{
          textAlign: "right",
          fontWeight: byd > toyota ? 800 : 500,
          color: byd > toyota ? C.blue : C.muted,
        }}
      >
        {format(byd)}
      </div>
      <div
        style={{
          textAlign: "right",
          fontWeight: toyota > byd ? 800 : 500,
          color: toyota > byd ? C.toyota : C.muted,
        }}
      >
        {format(toyota)}
      </div>
    </div>
  );
};

export const Infographic: React.FC = () => (
  <AbsoluteFill style={canvas}>
    <div
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        width: 1080,
        height: 10,
        backgroundColor: C.blue,
      }}
    />

    <Header left={68} top={47} width={944} compact />
    <Eyebrow left={68} top={168} size={31} />

    <div
      style={{
        ...position(63, 224, 960),
        fontSize: 98,
        fontWeight: 800,
        lineHeight: 0.995,
        letterSpacing: -4.9,
      }}
    >
      <div style={{ whiteSpace: "nowrap" }}>
        <span style={{ color: C.blue }}>BYD</span> pulls away
      </div>
      <div style={{ whiteSpace: "nowrap" }}>from Toyota</div>
    </div>

    <DateLine index={latest} left={68} top={459} size={43} />

    <StillRow make="BYD" top={550} />
    <StillRow make="TOYOTA" top={732} />

    <div
      style={{
        ...position(0, 911, 1080),
        height: 319,
        backgroundColor: C.paper,
        borderTop: `2px solid ${C.rule}`,
        borderBottom: `2px solid ${C.rule}`,
        boxSizing: "border-box",
      }}
    />

    <div
      style={{
        ...position(68, 937, 944),
        fontWeight: 800,
        fontSize: 45,
        lineHeight: 1.12,
        letterSpacing: -1.8,
        whiteSpace: "nowrap",
      }}
    >
      <span style={{ color: C.blue }}>BYD</span> took the lead in{" "}
      {dateLabel(crossing)}
    </div>

    <div
      style={{
        ...position(68, 1012, 944),
        display: "grid",
        gridTemplateColumns: "400px 272px 272px",
        fontWeight: 700,
        fontSize: 34,
        lineHeight: 1.2,
        letterSpacing: -0.8,
      }}
    >
      <div style={{ color: C.muted }}>12 months to</div>
      <div style={{ textAlign: "right", color: C.blue }}>BYD</div>
      <div style={{ textAlign: "right", color: C.toyota }}>Toyota</div>
    </div>

    <div
      style={{
        ...position(68, 1068, 944),
        height: 2,
        backgroundColor: C.rule,
      }}
    />

    <ComparisonRow index={crossing - 1} top={1085} />
    <ComparisonRow index={crossing} top={1153} />

    <Footer left={68} top={1266} width={944} rule={false} />
  </AbsoluteFill>
);
