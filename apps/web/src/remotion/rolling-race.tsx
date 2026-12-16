import { loadFont } from "@remotion/fonts";
import type { CSSProperties, ReactNode } from "react";
import {
  AbsoluteFill,
  Audio,
  Freeze,
  Img,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import extraBold from "../../assets/fonts/Geist-ExtraBold.ttf";
import medium from "../../assets/fonts/Geist-Medium.ttf";
import track1 from "../../assets/music/track-1.mp3";
import track2 from "../../assets/music/track-2.mp3";
import track3 from "../../assets/music/track-3.mp3";
import track4 from "../../assets/music/track-4.mp3";
import track5 from "../../assets/music/track-5.mp3";
import {
  ease,
  makeLabel,
  monthLabel,
  type RollingRaceProps,
  raceDuration,
  raceTime,
  rowPositions,
} from "./race";

const family = "Geist";
loadFont({ family, url: medium, weight: "500" });
loadFont({ family, url: extraBold, weight: "800" });

const ink = "#062F5C";
const blue = "#0961BB";
const light = "#8DBBF0";
const mute = "#486985";
const colours: Record<string, string> = {
  TOYOTA: blue,
  HONDA: "#008F96",
  NISSAN: "#E18140",
  MERCEDES: ink,
  BMW: "#5479CC",
  BYD: "#DA415F",
  HYUNDAI: "#59A5DF",
  MAZDA: "#7664B5",
  MITSUBISHI: "#BB5571",
  AUDI: "#008574",
  KIA: "#B87139",
  SUZUKI: "#517389",
  VOLKSWAGEN: "#558996",
  SUBARU: "#517389",
  CHERY: "#B92E42",
  GAC: "#008478",
  MG: "#AB4C84",
  PORSCHE: "#B99850",
  XPENG: "#4389CD",
  ZEEKR: "#41455A",
  TESLA: "#AA2531",
};

const ranks = Array.from({ length: 10 }, (_, row) =>
  String(row + 1).padStart(2, "0"),
);

// Positions match the Pillow renderer: x and y are the text's anchor point,
// vertically centred, on a 1080 × 1920 canvas.
function Text({
  x,
  y,
  size,
  children,
  colour = ink,
  bold = true,
  align = "left",
  style,
}: {
  x: number;
  y: number;
  size: number;
  children: ReactNode;
  colour?: string;
  bold?: boolean;
  align?: "left" | "right" | "centre";
  style?: CSSProperties;
}) {
  const shift = { left: "0", right: "-100%", centre: "-50%" }[align];
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        transform: `translate(${shift}, -50%)`,
        fontSize: size,
        fontWeight: bold ? 800 : 500,
        lineHeight: 1,
        color: colour,
        whiteSpace: "pre",
        ...style,
      }}
    >
      {children}
    </div>
  );
}

// The brand tracks, the same ones generated posts use, in musicTrack()'s
// order. Each runs 95 to 100 s, so it outlasts the 89 s race.
const tracks = [track1, track2, track3, track4, track5];

// One brand track, faded out over the last `fade` frames.
function Music({
  track,
  end,
  fade,
}: {
  track: number;
  end: number;
  fade: number;
}) {
  return (
    <Audio
      src={tracks[track - 1]}
      volume={(frame) =>
        interpolate(frame, [end - fade, end], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        })
      }
    />
  );
}

export function RollingRace({ months, logos, peak, music }: RollingRaceProps) {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const { index, progress } = raceTime(frame, months.length);
  const current = months[index];
  const next = months[Math.min(months.length - 1, index + 1)];
  const shown = progress ? next : current;
  const { makes, rows, rank, count } = rowPositions(
    current.leaders,
    next.leaders,
    progress,
  );
  const end = 67 + (900 * (index + progress)) / Math.max(1, months.length - 1);
  const first = months[0].month;
  const last = months[months.length - 1].month;
  return (
    <AbsoluteFill style={{ background: "white", fontFamily: family }}>
      <Music track={music} end={durationInFrames} fade={120} />
      <Img
        src={staticFile("brand/motormetrics-mark.png")}
        style={{ position: "absolute", left: 49, top: 144, width: 94 }}
      />
      <Img
        src={staticFile("brand/wordmark-primary.png")}
        style={{ position: "absolute", left: 129, top: 158, width: 404 }}
      />
      <Text x={970} y={192} size={30} colour={blue} align="right">
        {`${monthLabel(first)} – ${monthLabel(last)}`}
      </Text>
      <Text x={64} y={308} size={80}>
        Singapore’s
      </Text>
      <Text x={64} y={395} size={80}>
        top 10 makes
      </Text>
      <Text x={967} y={321} size={50} colour={blue} align="right">
        {monthLabel(shown.month).slice(0, 3).toUpperCase()}
      </Text>
      <Text x={970} y={404} size={90} colour={blue} align="right">
        {shown.month.slice(0, 4)}
      </Text>
      <Text x={66} y={494} size={37} colour={blue} bold={false}>
        New car registrations over the past 12 months
      </Text>
      <div
        style={{
          position: "absolute",
          left: 67,
          top: 555,
          width: 900,
          height: 10,
          borderRadius: 5,
          background: "#E5EFF9",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 67,
          top: 555,
          width: end - 67 + 1,
          height: 10,
          borderRadius: 4,
          background: blue,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: end - 11,
          top: 549,
          width: 22,
          height: 22,
          borderRadius: 11,
          background: blue,
        }}
      />
      {ranks.map((label, row) => (
        <Text
          key={label}
          x={56}
          y={630 + 85 * row}
          size={27}
          colour={mute}
          bold={false}
        >
          {label}
        </Text>
      ))}
      {makes
        .toSorted((left, right) => rank(1, right) - rank(1, left))
        .map((make) => {
          const row = rows.get(make) ?? 10;
          if (row >= 10) return null;
          // Fade makes leaving the top 10, and any row another make is
          // sliding over, as the Pillow renderer did.
          let opacity = ease((10 - row) / 0.8);
          for (const other of makes)
            if (rank(1, other) < rank(1, make))
              opacity *=
                0.08 +
                0.92 * ease(Math.abs((rows.get(other) ?? 10) - row) / 0.87);
          const settled = progress ? count(1, make) : count(0, make);
          const animated =
            count(0, make) * (1 - progress) + count(1, make) * progress;
          const length = Math.round((animated * 405) / peak);
          const label = makeLabel(make);
          const y = 630 + Math.round(row * 85);
          const logo = logos[make];
          return (
            <div key={make} style={{ opacity }}>
              {logo && (
                <Img
                  src={logo}
                  style={{
                    position: "absolute",
                    left: 114,
                    top: y - 28.5,
                    width: 72,
                    height: 57,
                    objectFit: "contain",
                  }}
                />
              )}
              <Text x={203} y={y} size={label.length > 10 ? 26 : 32}>
                {label}
              </Text>
              <div
                style={{
                  position: "absolute",
                  left: 437,
                  top: y - 22,
                  width: length,
                  height: 44,
                  borderRadius: Math.min(9, length / 2),
                  background: colours[make.split(" ")[0]] ?? ink,
                }}
              />
              <Text
                x={452 + length}
                y={y}
                size={33}
                style={{ opacity: 1 - 0.85 * 4 * progress * (1 - progress) }}
              >
                {settled.toLocaleString("en-SG")}
              </Text>
            </div>
          );
        })}
      <div
        style={{
          position: "absolute",
          left: 63,
          top: 1458,
          width: 911,
          height: 152,
          borderRadius: 28,
          background: ink,
        }}
      />
      <Text x={519} y={1504} size={42} colour="white" align="centre">
        {shown.callout.title}
      </Text>
      <Text
        x={519}
        y={1563}
        size={31}
        colour={light}
        bold={false}
        align="centre"
      >
        {shown.callout.detail}
      </Text>
      <Text x={65} y={1670} size={30} colour={mute} bold={false}>
        MotorMetrics / LTA
      </Text>
      <Text x={973} y={1670} size={32} colour={blue} align="right">
        motormetrics.app
      </Text>
    </AbsoluteFill>
  );
}

// The Instagram Story: the race's last frame held still. Freeze would hold
// the music on one frame too, so the Story plays its own from outside it.
export function RollingRaceStory(props: RollingRaceProps) {
  const { durationInFrames, fps } = useVideoConfig();
  return (
    <>
      <Freeze frame={raceDuration(props.months.length) - 1}>
        <RollingRace {...props} />
      </Freeze>
      <Music track={props.music} end={durationInFrames} fade={fps} />
    </>
  );
}
