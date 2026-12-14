import React from "react";
import {
  AbsoluteFill,
  Easing,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { loadFont } from "@remotion/fonts";
import data from "./data.json";

/* ---------- Fonts ---------- */
const FONT = "Geist";
const FONT_STACK = `${FONT}, Helvetica, Arial, sans-serif`;
loadFont({ family: FONT, url: staticFile("Geist-Medium.ttf"), weight: "500" });
loadFont({ family: FONT, url: staticFile("Geist-SemiBold.ttf"), weight: "600" });
loadFont({ family: FONT, url: staticFile("Geist-Bold.ttf"), weight: "700" });
loadFont({ family: FONT, url: staticFile("Geist-ExtraBold.ttf"), weight: "800" });

/* ---------- Types ---------- */
type Entry = { make: string; rolling12: number };
type Month = { month: string; top: Entry[] };
type Overtake = {
  month: string;
  make: string;
  passed: string;
  newRank: number;
  total: number;
  otherTotal: number;
};
type Data = {
  metric: string;
  source: string;
  latestMonth: string;
  months: Month[];
  overtakes: Overtake[];
};
const D = data as unknown as Data;

/* ---------- Palette ---------- */
const INK = "#062F5C";
const BLUE = "#0961BB";
const LIGHT = "#8DBBF0";
const MUTED = "#486985";
const BG = "#F5F8FC";
const WHITE = "#FFFFFF";
const TRACK = "#E4ECF6";
const GRID = "#DCE6F2";
const TOYOTA_C = "#D1495B";
const TESLA_C = "#1F9E89";
const NEW_C = "#E39A2C";
const NEW_TEXT = "#A3640F";

/* ---------- Layout ---------- */
const W = 1080;
const PAD = 72;
const CONTENT_W = W - PAD * 2;
const CLAMP = { extrapolateLeft: "clamp" as const, extrapolateRight: "clamp" as const };

/* ---------- Helpers ---------- */
const fmt = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const UPPER = new Set(["BYD", "BMW", "MG", "GAC"]);
const makeName = (m: string) => {
  if (m === "MERCEDES BENZ") return "Mercedes-Benz";
  if (UPPER.has(m)) return m;
  return m
    .toLowerCase()
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
};
const SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const monthLabel = (ym: string, long = false) => {
  const [y, m] = ym.split("-").map(Number);
  return `${(long ? LONG : SHORT)[m - 1]} ${y}`;
};

/* ---------- Derived data ---------- */
const MONTHS = D.months;
const N = MONTHS.length;
const FIRST = MONTHS[0];
const LATEST = MONTHS[N - 1];
const valueAt = (m: Month, make: string): number | null => {
  const e = m.top.find((x) => x.make === make);
  return e ? e.rolling12 : null;
};
const rankAt = (m: Month, make: string): number | null => {
  const i = m.top.findIndex((x) => x.make === make);
  return i < 0 ? null : i + 1;
};
const seriesOf = (make: string): number[] => MONTHS.map((m) => valueAt(m, make) ?? 0);

const BYD_NOW = valueAt(LATEST, "BYD") ?? 0;
const TOY_NOW = valueAt(LATEST, "TOYOTA") ?? 0;
const twiceText = BYD_NOW > 2 * TOY_NOW ? "more than twice" : "more than";
const FLIP: Overtake =
  D.overtakes.find((o) => o.make === "BYD" && o.passed === "TOYOTA") ?? D.overtakes[0];
const FLIP_INDEX = Math.max(0, MONTHS.findIndex((m) => m.month === FLIP.month));
const GLOBAL_MAX = Math.max(...MONTHS.flatMap((m) => m.top.map((e) => e.rolling12)));

const NEW_ENTRANTS = LATEST.top
  .map((e, k) => ({ make: e.make, value: e.rolling12, rank: k + 1 }))
  .filter((r) => rankAt(FIRST, r.make) === null);
const NEW_SET = new Set(NEW_ENTRANTS.map((r) => r.make));

const colourFor = (make: string) => {
  if (make === "BYD") return BLUE;
  if (make === "TOYOTA") return TOYOTA_C;
  if (make === "TESLA") return TESLA_C;
  if (NEW_SET.has(make)) return NEW_C;
  return LIGHT;
};

type Step = { month: string; text: string; value: number };
const TESLA_STEPS: Step[] = (() => {
  const steps: Step[] = [];
  steps.push({
    month: FIRST.month,
    text: `Ranked No. ${rankAt(FIRST, "TESLA")}`,
    value: valueAt(FIRST, "TESLA") ?? 0,
  });
  const byMonth = new Map<string, Overtake[]>();
  D.overtakes
    .filter((o) => o.make === "TESLA" && o.month > FIRST.month)
    .forEach((o) => {
      const l = byMonth.get(o.month) ?? [];
      l.push(o);
      byMonth.set(o.month, l);
    });
  Array.from(byMonth.entries())
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .forEach(([month, list]) => {
      const names = list.map((o) => makeName(o.passed));
      const joined =
        names.length > 1
          ? `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`
          : names[0];
      const rank = Math.min(...list.map((o) => o.newRank));
      steps.push({ month, text: `Passed ${joined} to No. ${rank}`, value: list[0].total });
    });
  if (steps[steps.length - 1].month !== LATEST.month) {
    steps.push({
      month: LATEST.month,
      text: `Ranked No. ${rankAt(LATEST, "TESLA")}`,
      value: valueAt(LATEST, "TESLA") ?? 0,
    });
  }
  return steps;
})();

/* ---------- Shared components ---------- */
const Logo: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 40 40">
    <rect width="40" height="40" rx="10" fill={INK} />
    <rect x="9" y="22" width="5.5" height="10" rx="1.5" fill={LIGHT} />
    <rect x="17.25" y="15" width="5.5" height="17" rx="1.5" fill={LIGHT} />
    <rect x="25.5" y="8" width="5.5" height="24" rx="1.5" fill={WHITE} />
  </svg>
);

const Wordmark: React.FC<{ size: number }> = ({ size }) => (
  <div style={{ display: "flex", alignItems: "center", gap: size * 0.32 }}>
    <Logo size={size * 1.15} />
    <div
      style={{
        fontFamily: FONT_STACK,
        fontWeight: 800,
        fontSize: size,
        letterSpacing: -size * 0.02,
        color: INK,
        lineHeight: 1,
      }}
    >
      Motor<span style={{ color: BLUE }}>Metrics</span>
    </div>
  </div>
);

const Rise: React.FC<{ delay?: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({
  delay = 0,
  style,
  children,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 200, mass: 0.7 } });
  return (
    <div style={{ ...style, opacity: s, transform: `translateY(${(1 - s) * 40}px)` }}>{children}</div>
  );
};

const Kicker: React.FC<{ children?: React.ReactNode; color?: string }> = ({ children, color = BLUE }) => (
  <div style={{ fontWeight: 700, fontSize: 32, letterSpacing: 3, textTransform: "uppercase", color }}>
    {children}
  </div>
);

const Headline: React.FC<{ size: number; children?: React.ReactNode }> = ({ size, children }) => (
  <div
    style={{
      fontWeight: 800,
      fontSize: size,
      lineHeight: 1.04,
      letterSpacing: -size * 0.03,
      color: INK,
    }}
  >
    {children}
  </div>
);

const Sub: React.FC<{ children?: React.ReactNode }> = ({ children }) => (
  <div style={{ fontWeight: 600, fontSize: 32, lineHeight: 1.3, color: MUTED }}>{children}</div>
);

const Bar: React.FC<{
  width: number;
  height: number;
  colour: string;
  frac: number;
  progress: number;
  marginTop?: number;
}> = ({ width, height, colour, frac, progress, marginTop = 12 }) => (
  <div
    style={{
      width,
      height,
      marginTop,
      background: TRACK,
      borderRadius: height / 2,
      overflow: "hidden",
    }}
  >
    <div
      style={{
        width: Math.max(0, width * frac * progress),
        height: "100%",
        background: colour,
        borderRadius: height / 2,
      }}
    />
  </div>
);

const RankRow: React.FC<{
  label: string;
  make: string;
  value: number;
  max: number;
  delay: number;
}> = ({ label, make, value, max, delay }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const g = spring({ frame: frame - delay - 4, fps, config: { damping: 200 } });
  return (
    <Rise delay={delay} style={{ marginTop: 30 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <div style={{ display: "flex", alignItems: "baseline", gap: 20 }}>
          <span style={{ fontSize: 32, fontWeight: 700, color: MUTED, minWidth: 96 }}>{label}</span>
          <span style={{ fontSize: 46, fontWeight: 700, color: INK }}>{makeName(make)}</span>
        </div>
        <span style={{ fontSize: 52, fontWeight: 800, color: INK, fontVariantNumeric: "tabular-nums" }}>
          {fmt(value)}
        </span>
      </div>
      <Bar width={CONTENT_W} height={26} colour={colourFor(make)} frac={value / max} progress={g} />
    </Rise>
  );
};

const SceneFade: React.FC<{ dur: number; fadeIn: boolean; fadeOut: boolean; children?: React.ReactNode }> = ({
  dur,
  fadeIn,
  fadeOut,
  children,
}) => {
  const frame = useCurrentFrame();
  const fin = fadeIn ? interpolate(frame, [0, 10], [0, 1], CLAMP) : 1;
  const fout = fadeOut ? interpolate(frame, [dur - 10, dur], [1, 0], CLAMP) : 1;
  return <AbsoluteFill style={{ opacity: Math.min(fin, fout) }}>{children}</AbsoluteFill>;
};

const VideoChrome: React.FC<{ showHeader: boolean }> = ({ showHeader }) => (
  <AbsoluteFill>
    <div
      style={{
        position: "absolute",
        top: 120,
        left: PAD,
        right: PAD,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        opacity: showHeader ? 1 : 0,
      }}
    >
      <Wordmark size={46} />
      <div style={{ fontSize: 28, fontWeight: 600, color: MUTED }}>Singapore</div>
    </div>
    <div
      style={{
        position: "absolute",
        top: 1636,
        left: PAD,
        right: PAD,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        borderTop: `2px solid ${GRID}`,
        paddingTop: 22,
      }}
    >
      <div style={{ fontSize: 28, fontWeight: 600, color: MUTED }}>Source: LTA</div>
      <div style={{ fontSize: 28, fontWeight: 700, color: BLUE }}>motormetrics.app</div>
    </div>
  </AbsoluteFill>
);

/* ---------- Scene 1: Hook ---------- */
const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const rows = [
    { make: "BYD", value: BYD_NOW, delay: 16 },
    { make: "TOYOTA", value: TOY_NOW, delay: 24 },
  ];
  return (
    <AbsoluteFill style={{ padding: `300px ${PAD}px 0` }}>
      <Rise>
        <Kicker>Singapore new car registrations</Kicker>
      </Rise>
      <Rise delay={3} style={{ marginTop: 24 }}>
        <Headline size={94}>
          <span style={{ color: BLUE }}>BYD</span> now has {twiceText}{" "}
          <span style={{ color: TOYOTA_C }}>{"Toyota's"}</span> registrations
        </Headline>
      </Rise>
      <Rise delay={12} style={{ marginTop: 64 }}>
        <Sub>12 months to {monthLabel(LATEST.month, true)}</Sub>
      </Rise>
      {rows.map((r) => (
        <Rise key={r.make} delay={r.delay} style={{ marginTop: 34 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
            <div style={{ fontWeight: 700, fontSize: 50, color: INK }}>{makeName(r.make)}</div>
            <div
              style={{
                fontWeight: 800,
                fontSize: 84,
                color: colourFor(r.make),
                fontVariantNumeric: "tabular-nums",
                letterSpacing: -2,
              }}
            >
              {fmt(r.value)}
            </div>
          </div>
          <Bar
            width={CONTENT_W}
            height={34}
            colour={colourFor(r.make)}
            frac={r.value / BYD_NOW}
            progress={spring({ frame: frame - r.delay - 4, fps, config: { damping: 200 } })}
          />
        </Rise>
      ))}
    </AbsoluteFill>
  );
};

/* ---------- Scene 2: Where it started ---------- */
const ThenScene: React.FC = () => {
  const rows = FIRST.top.slice(0, 5);
  const max = rows[0].rolling12;
  const leader = rows[0].make;
  return (
    <AbsoluteFill style={{ padding: `300px ${PAD}px 0` }}>
      <Rise>
        <Kicker>{`Back in ${monthLabel(FIRST.month, true)}`}</Kicker>
      </Rise>
      <Rise delay={3} style={{ marginTop: 20 }}>
        <Headline size={88}>
          <span style={{ color: colourFor(leader) }}>{makeName(leader)}</span> led.{" "}
          <span style={{ color: BLUE }}>BYD</span> was No. {rankAt(FIRST, "BYD")}.
        </Headline>
      </Rise>
      <Rise delay={8} style={{ marginTop: 24 }}>
        <Sub>Registrations in the 12 months to {monthLabel(FIRST.month)}</Sub>
      </Rise>
      <div style={{ marginTop: 26 }}>
        {rows.map((r, k) => (
          <RankRow
            key={r.make}
            label={`No. ${k + 1}`}
            make={r.make}
            value={r.rolling12}
            max={max}
            delay={14 + k * 6}
          />
        ))}
      </div>
    </AbsoluteFill>
  );
};

/* ---------- Scene 3: The overtake (line chart) ---------- */
const LineScene: React.FC = () => {
  const frame = useCurrentFrame();
  const prog = interpolate(frame, [18, 150], [0, N - 1], {
    ...CLAMP,
    easing: Easing.inOut(Easing.cubic),
  });
  const CH = 780;
  const PL = 10;
  const PR = 640;
  const PT = 30;
  const PB = 660;
  const lines = [
    { make: "BYD", vals: seriesOf("BYD") },
    { make: "TOYOTA", vals: seriesOf("TOYOTA") },
  ];
  const ymax = Math.max(...lines.flatMap((l) => l.vals)) * 1.06;
  const xs = (i: number) => PL + ((PR - PL) * i) / (N - 1);
  const ys = (v: number) => PB - ((PB - PT) * v) / ymax;
  const whole = Math.floor(prog);
  const valAt = (vals: number[], p: number) => {
    const w = Math.floor(p);
    if (w >= N - 1) return vals[N - 1];
    return vals[w] + (vals[w + 1] - vals[w]) * (p - w);
  };
  const path = (vals: number[]) => {
    let d = "";
    for (let i = 0; i <= Math.min(whole, N - 1); i++) d += `${i ? "L" : "M"}${xs(i)},${ys(vals[i])} `;
    if (whole < N - 1) d += `L${xs(prog)},${ys(valAt(vals, prog))}`;
    return d;
  };
  const endOp = interpolate(frame, [148, 165], [0, 1], CLAMP);
  const startOp = interpolate(frame, [12, 24], [0, 1], CLAMP);
  const flipOp = interpolate(prog, [FLIP_INDEX, FLIP_INDEX + 0.8], [0, 1], CLAMP);
  const xf = xs(FLIP_INDEX);
  const yf = ys(FLIP.total);
  const headVals = lines.map((l) => valAt(l.vals, prog));
  const topIdx = headVals[0] >= headVals[1] ? 0 : 1;
  const BOX_Y = 470;

  return (
    <AbsoluteFill style={{ padding: `300px ${PAD}px 0` }}>
      <Rise>
        <Kicker>The overtake</Kicker>
      </Rise>
      <Rise delay={3} style={{ marginTop: 20 }}>
        <Headline size={84}>
          In {monthLabel(FLIP.month, true)}, <span style={{ color: BLUE }}>BYD</span> passed{" "}
          <span style={{ color: TOYOTA_C }}>Toyota</span>
        </Headline>
      </Rise>
      <Rise delay={8} style={{ marginTop: 20 }}>
        <Sub>Rolling 12-month registrations</Sub>
      </Rise>
      <svg width={CONTENT_W} height={CH} style={{ marginTop: 30, overflow: "visible", fontFamily: FONT_STACK }}>
        {[0.25, 0.5, 0.75].map((q) => (
          <line key={q} x1={PL} x2={PR} y1={PB - (PB - PT) * q} y2={PB - (PB - PT) * q} stroke={GRID} strokeWidth={2} />
        ))}
        <line x1={PL} x2={PR} y1={PB} y2={PB} stroke={LIGHT} strokeWidth={3} />
        <text x={PL} y={PB + 50} fontSize={28} fontWeight={600} fill={MUTED}>
          {monthLabel(FIRST.month)}
        </text>
        <text x={PR} y={PB + 50} fontSize={28} fontWeight={600} fill={MUTED} textAnchor="end">
          {monthLabel(LATEST.month)}
        </text>

        {/* flip marker */}
        <g opacity={flipOp}>
          <line x1={xf} x2={xf} y1={PT} y2={PB} stroke={LIGHT} strokeWidth={2} strokeDasharray="8 8" />
          <line x1={xf} x2={xf} y1={yf + 16} y2={BOX_Y} stroke={INK} strokeWidth={2} />
          <rect x={xf - 40} y={BOX_Y} width={340} height={140} rx={18} fill={WHITE} stroke={LIGHT} strokeWidth={2} />
          <text x={xf - 12} y={BOX_Y + 58} fontSize={38} fontWeight={700} fill={BLUE}>
            BYD <tspan fontWeight={800} fill={INK}>{fmt(FLIP.total)}</tspan>
          </text>
          <text x={xf - 12} y={BOX_Y + 112} fontSize={38} fontWeight={700} fill={TOYOTA_C}>
            Toyota <tspan fontWeight={800} fill={INK}>{fmt(FLIP.otherTotal)}</tspan>
          </text>
        </g>

        {/* start values */}
        {lines.map((l, k) => {
          const higher = l.vals[0] >= lines[1 - k].vals[0];
          return (
            <text
              key={`s-${l.make}`}
              x={PL}
              y={ys(l.vals[0]) + (higher ? -18 : 40)}
              fontSize={28}
              fontWeight={700}
              fill={colourFor(l.make)}
              opacity={startOp}
            >
              {fmt(l.vals[0])}
            </text>
          );
        })}

        {/* lines */}
        {lines.map((l) => (
          <path
            key={l.make}
            d={path(l.vals)}
            fill="none"
            stroke={colourFor(l.make)}
            strokeWidth={9}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {flipOp > 0 && <circle cx={xf} cy={yf} r={13} fill={WHITE} stroke={INK} strokeWidth={5} opacity={flipOp} />}

        {/* heads and labels */}
        {lines.map((l, k) => {
          const hx = xs(prog);
          const hy = ys(headVals[k]);
          const drawY = k === topIdx ? hy - 18 : hy + 42;
          const nameY = interpolate(endOp, [0, 1], [drawY, hy - 6]);
          return (
            <g key={`h-${l.make}`}>
              <circle cx={hx} cy={hy} r={12} fill={colourFor(l.make)} stroke={WHITE} strokeWidth={4} />
              <text x={hx + 24} y={nameY} fontSize={32} fontWeight={700} fill={colourFor(l.make)}>
                {makeName(l.make)}
              </text>
              <text
                x={hx + 24}
                y={hy + 50}
                fontSize={54}
                fontWeight={800}
                fill={INK}
                opacity={endOp}
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {fmt(l.vals[N - 1])}
              </text>
            </g>
          );
        })}
      </svg>
    </AbsoluteFill>
  );
};

/* ---------- Scene 4: Bar race ---------- */
const RACE_TRANS = 7;
const RACE_LEAD = 24;
const KEY_MONTHS = new Set(
  D.overtakes.filter((o) => o.newRank <= 3 && o.month > FIRST.month).map((o) => o.month)
);
const holdFor = (i: number) => {
  if (i === 0) return 18;
  if (i === N - 1) return 40;
  return KEY_MONTHS.has(MONTHS[i].month) ? 32 : 2;
};
const RACE_STARTS: number[] = (() => {
  const s = [RACE_LEAD];
  for (let i = 0; i < N - 1; i++) s.push(s[i] + holdFor(i) + RACE_TRANS);
  return s;
})();
const RACE_DUR = RACE_STARTS[N - 1] + holdFor(N - 1) + 12;
const raceState = (frame: number) => {
  let i = 0;
  for (let k = 0; k < N; k++) if (frame >= RACE_STARTS[k]) i = k;
  const local = frame - RACE_STARTS[i];
  let t = 0;
  if (i < N - 1 && local > holdFor(i)) {
    t = Easing.inOut(Easing.cubic)(Math.min(1, (local - holdFor(i)) / RACE_TRANS));
  }
  return { i, t, local };
};
const RACE_ROW = 96;
const NAME_X = PAD + 60;
const BAR_X = 400;
const BAR_MAX = W - PAD - BAR_X - 140;

const RaceScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const { i, t, local } = raceState(frame);
  const A = MONTHS[i];
  const B = MONTHS[Math.min(i + 1, N - 1)];
  const shown = t < 0.5 ? A : B;
  const grow = spring({ frame: frame - 4, fps, config: { damping: 200 } });
  const makes = Array.from(new Set([...A.top, ...B.top].map((e) => e.make)));

  const isKey = KEY_MONTHS.has(A.month) && t === 0 && local >= 0;
  const hold = holdFor(i);
  const calloutOp = isKey ? interpolate(local, [0, 5, hold - 3, hold], [0, 1, 1, 0], CLAMP) : 0;
  const calloutText = isKey
    ? D.overtakes
        .filter((o) => o.month === A.month && o.newRank <= 3)
        .map((o) => `${makeName(o.make)} passes ${makeName(o.passed)} for No. ${o.newRank}`)
        .join(" · ")
    : "";

  return (
    <AbsoluteFill>
      <div style={{ position: "absolute", top: 290, left: PAD, right: PAD }}>
        <Rise>
          <Kicker>Top 10 makes, month by month</Kicker>
        </Rise>
        <div
          style={{
            fontSize: 100,
            fontWeight: 800,
            letterSpacing: -3,
            lineHeight: 1.1,
            marginTop: 8,
            color: INK,
          }}
        >
          {monthLabel(shown.month, true)}
        </div>
        <div style={{ height: 50, marginTop: 4, fontSize: 38, fontWeight: 700, color: BLUE, opacity: calloutOp }}>
          {calloutText}
        </div>
      </div>
      <div
        style={{
          position: "absolute",
          top: 580,
          left: 0,
          width: W,
          height: RACE_ROW * 10,
          overflow: "hidden",
        }}
      >
        {Array.from({ length: 10 }).map((_, k) => (
          <div
            key={`r${k}`}
            style={{
              position: "absolute",
              left: PAD,
              top: k * RACE_ROW,
              height: RACE_ROW,
              lineHeight: `${RACE_ROW}px`,
              fontSize: 30,
              fontWeight: 700,
              color: MUTED,
            }}
          >
            {k + 1}
          </div>
        ))}
        {makes.map((make) => {
          const ra = rankAt(A, make) ?? 13;
          const rb = rankAt(B, make) ?? 13;
          const rank = ra + (rb - ra) * t;
          const va = valueAt(A, make);
          const vb = valueAt(B, make);
          const v0 = va ?? vb ?? 0;
          const v1 = vb ?? va ?? 0;
          const v = v0 + (v1 - v0) * t;
          const op = (va !== null ? 1 : 0) * (1 - t) + (vb !== null ? 1 : 0) * t;
          const shownVal = valueAt(shown, make);
          const barW = ((BAR_MAX * v) / GLOBAL_MAX) * grow;
          return (
            <div
              key={make}
              style={{
                position: "absolute",
                left: 0,
                top: (rank - 1) * RACE_ROW,
                width: W,
                height: RACE_ROW,
                opacity: op,
              }}
            >
              <div
                style={{
                  position: "absolute",
                  left: NAME_X,
                  top: 0,
                  lineHeight: `${RACE_ROW}px`,
                  fontSize: 34,
                  fontWeight: 700,
                  color: INK,
                  whiteSpace: "nowrap",
                }}
              >
                {makeName(make)}
              </div>
              <div
                style={{
                  position: "absolute",
                  left: BAR_X,
                  top: 18,
                  height: 60,
                  width: barW,
                  background: colourFor(make),
                  borderRadius: 10,
                }}
              />
              {shownVal !== null && (
                <div
                  style={{
                    position: "absolute",
                    left: BAR_X + barW + 14,
                    top: 0,
                    lineHeight: `${RACE_ROW}px`,
                    fontSize: 32,
                    fontWeight: 700,
                    color: INK,
                    fontVariantNumeric: "tabular-nums",
                    opacity: grow,
                  }}
                >
                  {fmt(shownVal)}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div style={{ position: "absolute", top: 1556, left: PAD, fontSize: 26, fontWeight: 600, color: MUTED }}>
        Rolling 12-month new car registrations
      </div>
    </AbsoluteFill>
  );
};

/* ---------- Scene 5: Tesla ---------- */
const TeslaScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ROW = 190;
  const lineGrow = spring({ frame: frame - 16, fps, config: { damping: 200 }, durationInFrames: 50 });
  return (
    <AbsoluteFill style={{ padding: `300px ${PAD}px 0` }}>
      <Rise>
        <Kicker color={TESLA_C}>The climber</Kicker>
      </Rise>
      <Rise delay={3} style={{ marginTop: 20 }}>
        <Headline size={88}>
          <span style={{ color: TESLA_C }}>Tesla</span> rose from No. {rankAt(FIRST, "TESLA")} to No.{" "}
          {rankAt(LATEST, "TESLA")}
        </Headline>
      </Rise>
      <Rise delay={8} style={{ marginTop: 20 }}>
        <Sub>Rolling 12-month registrations</Sub>
      </Rise>
      <div style={{ marginTop: 40, position: "relative" }}>
        <div
          style={{
            position: "absolute",
            left: 15,
            top: ROW / 2,
            width: 4,
            height: (TESLA_STEPS.length - 1) * ROW,
            background: TESLA_C,
            opacity: 0.35,
            transform: `scaleY(${lineGrow})`,
            transformOrigin: "top",
          }}
        />
        {TESLA_STEPS.map((s, k) => {
          const last = k === TESLA_STEPS.length - 1;
          return (
            <Rise key={`${s.month}-${k}`} delay={16 + k * 12} style={{ display: "flex", alignItems: "center", height: ROW }}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  background: last ? TESLA_C : WHITE,
                  border: `6px solid ${TESLA_C}`,
                  boxSizing: "border-box",
                  marginRight: 32,
                  flexShrink: 0,
                  position: "relative",
                }}
              />
              <div style={{ flex: 1, paddingRight: 20 }}>
                <div style={{ fontSize: 30, fontWeight: 600, color: MUTED }}>{monthLabel(s.month, true)}</div>
                <div style={{ fontSize: 36, fontWeight: 700, color: INK, marginTop: 6, lineHeight: 1.2 }}>{s.text}</div>
              </div>
              <div
                style={{
                  fontSize: 60,
                  fontWeight: 800,
                  color: TESLA_C,
                  fontVariantNumeric: "tabular-nums",
                  letterSpacing: -1,
                }}
              >
                {fmt(s.value)}
              </div>
            </Rise>
          );
        })}
      </div>
    </AbsoluteFill>
  );
};

/* ---------- Scene 6: New entries ---------- */
const NewScene: React.FC = () => {
  const max = Math.max(...NEW_ENTRANTS.map((r) => r.value));
  return (
    <AbsoluteFill style={{ padding: `300px ${PAD}px 0` }}>
      <Rise>
        <Kicker color={NEW_TEXT}>Further down the table</Kicker>
      </Rise>
      <Rise delay={3} style={{ marginTop: 20 }}>
        <Headline size={88}>New entries in the top 12</Headline>
      </Rise>
      <Rise delay={8} style={{ marginTop: 20 }}>
        <Sub>
          None were in the top 12 in {monthLabel(FIRST.month, true)}. Registrations, 12 months to{" "}
          {monthLabel(LATEST.month)}:
        </Sub>
      </Rise>
      <div style={{ marginTop: 14 }}>
        {NEW_ENTRANTS.map((r, k) => (
          <RankRow
            key={r.make}
            label={`No. ${r.rank}`}
            make={r.make}
            value={r.value}
            max={max}
            delay={14 + k * 6}
          />
        ))}
      </div>
    </AbsoluteFill>
  );
};

/* ---------- Scene 7: Outro ---------- */
const OutroScene: React.FC = () => (
  <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", padding: PAD }}>
    <Rise>
      <Wordmark size={84} />
    </Rise>
    <Rise delay={8} style={{ marginTop: 90 }}>
      <div style={{ fontSize: 54, fontWeight: 700, color: INK, textAlign: "center" }}>
        See the full makes ranking
      </div>
    </Rise>
    <Rise delay={14} style={{ marginTop: 22 }}>
      <div style={{ fontSize: 80, fontWeight: 800, color: BLUE, letterSpacing: -2 }}>motormetrics.app</div>
    </Rise>
    <Rise delay={22} style={{ marginTop: 56 }}>
      <div
        style={{
          background: INK,
          color: WHITE,
          fontSize: 40,
          fontWeight: 700,
          padding: "20px 48px",
          borderRadius: 999,
        }}
      >
        Link in bio
      </div>
    </Rise>
    <Rise delay={30} style={{ marginTop: 70 }}>
      <div style={{ fontSize: 30, fontWeight: 600, color: MUTED, textAlign: "center", lineHeight: 1.35 }}>
        {D.metric}
      </div>
    </Rise>
  </AbsoluteFill>
);

/* ---------- Timeline ---------- */
type SceneDef = { id: string; dur: number; C: React.FC };
const SCENE_DEFS: SceneDef[] = [
  { id: "hook", dur: 105, C: HookScene },
  { id: "then", dur: 120, C: ThenScene },
  { id: "line", dur: 210, C: LineScene },
  { id: "race", dur: RACE_DUR, C: RaceScene },
  { id: "tesla", dur: 150, C: TeslaScene },
  { id: "new", dur: 150, C: NewScene },
  { id: "outro", dur: 135, C: OutroScene },
];
const SCENES = SCENE_DEFS.reduce<(SceneDef & { from: number })[]>((acc, s) => {
  const prev = acc[acc.length - 1];
  acc.push({ ...s, from: prev ? prev.from + prev.dur : 0 });
  return acc;
}, []);
const OUTRO_FROM = SCENES[SCENES.length - 1].from;

export const durationInFrames: number = Math.min(
  1350,
  SCENES[SCENES.length - 1].from + SCENES[SCENES.length - 1].dur
);

export const Video: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ backgroundColor: BG, fontFamily: FONT_STACK, color: INK }}>
      {SCENES.map((s, k) => {
        const C = s.C;
        return (
          <Sequence key={s.id} from={s.from} durationInFrames={s.dur}>
            <SceneFade dur={s.dur} fadeIn={k > 0} fadeOut={k < SCENES.length - 1}>
              <C />
            </SceneFade>
          </Sequence>
        );
      })}
      <VideoChrome showHeader={frame < OUTRO_FROM} />
    </AbsoluteFill>
  );
};

/* ---------- Infographic ---------- */
const InfoChart: React.FC<{ w: number; h: number }> = ({ w, h }) => {
  const PL = 28;
  const PR = 640;
  const PT = 70;
  const PB = h - 56;
  const series = ["BYD", "TOYOTA", "TESLA"].map((m) => ({ make: m, vals: seriesOf(m) }));
  const ymax = Math.max(...series.flatMap((s) => s.vals)) * 1.08;
  const xs = (i: number) => PL + ((PR - PL) * i) / (N - 1);
  const ys = (v: number) => PB - ((PB - PT) * v) / ymax;
  const ends = series
    .map((s) => ({ make: s.make, value: s.vals[N - 1], y: ys(s.vals[N - 1]) }))
    .sort((a, b) => a.y - b.y);
  for (let k = 1; k < ends.length; k++) {
    if (ends[k].y < ends[k - 1].y + 32) ends[k].y = ends[k - 1].y + 32;
  }
  const topStart = series.reduce((a, b) => (a.vals[0] >= b.vals[0] ? a : b)).make;
  const xf = xs(FLIP_INDEX);
  const yf = ys(FLIP.total);
  return (
    <svg width={w} height={h} style={{ fontFamily: FONT_STACK, overflow: "visible" }}>
      <text x={PL} y={42} fontSize={22} fontWeight={700} fill={INK}>
        Rolling 12-month registrations, {monthLabel(FIRST.month)} – {monthLabel(LATEST.month)}
      </text>
      {[0.25, 0.5, 0.75].map((q) => (
        <line key={q} x1={PL} x2={PR} y1={PB - (PB - PT) * q} y2={PB - (PB - PT) * q} stroke={GRID} strokeWidth={1.5} />
      ))}
      <line x1={PL} x2={PR} y1={PB} y2={PB} stroke={LIGHT} strokeWidth={2} />
      <line x1={xf} x2={xf} y1={124} y2={yf - 10} stroke={INK} strokeWidth={1.5} strokeDasharray="4 4" />
      <text x={xf} y={94} fontSize={18} fontWeight={700} fill={BLUE} textAnchor="middle">
        {monthLabel(FLIP.month)}
      </text>
      <text x={xf} y={116} fontSize={18} fontWeight={600} fill={INK} textAnchor="middle">
        BYD passes Toyota
      </text>
      {series.map((s) => (
        <path
          key={s.make}
          d={s.vals.map((v, i) => `${i ? "L" : "M"}${xs(i)},${ys(v)}`).join(" ")}
          fill="none"
          stroke={colourFor(s.make)}
          strokeWidth={5}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
      <circle cx={xf} cy={yf} r={7} fill={WHITE} stroke={INK} strokeWidth={3} />
      {series.map((s) => (
        <text
          key={`st-${s.make}`}
          x={PL}
          y={ys(s.vals[0]) + (s.make === topStart ? -12 : 26)}
          fontSize={18}
          fontWeight={700}
          fill={colourFor(s.make)}
        >
          {fmt(s.vals[0])}
        </text>
      ))}
      {series.map((s) => (
        <circle key={`e-${s.make}`} cx={PR} cy={ys(s.vals[N - 1])} r={6} fill={colourFor(s.make)} />
      ))}
      {ends.map((e) => (
        <text key={`l-${e.make}`} x={PR + 18} y={e.y + 7} fontSize={22} fontWeight={700} fill={colourFor(e.make)}>
          {makeName(e.make)}
          <tspan dx={10} fontWeight={800} fill={INK}>
            {fmt(e.value)}
          </tspan>
        </text>
      ))}
      <text x={PL} y={PB + 34} fontSize={18} fontWeight={600} fill={MUTED}>
        {monthLabel(FIRST.month)}
      </text>
      <text x={PR} y={PB + 34} fontSize={18} fontWeight={600} fill={MUTED} textAnchor="end">
        {monthLabel(LATEST.month)}
      </text>
    </svg>
  );
};

export const Infographic: React.FC = () => {
  const IP = 64;
  const ICW = 1080 - IP * 2;
  const rows = LATEST.top.slice(0, 10);
  const max = rows[0].rolling12;
  return (
    <AbsoluteFill style={{ backgroundColor: BG, fontFamily: FONT_STACK, color: INK }}>
      <div
        style={{
          position: "absolute",
          top: 52,
          left: IP,
          right: IP,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Wordmark size={34} />
        <div style={{ fontSize: 22, fontWeight: 600, color: MUTED }}>
          Singapore · {monthLabel(LATEST.month, true)}
        </div>
      </div>

      <div style={{ position: "absolute", top: 122, left: IP, width: ICW }}>
        <div style={{ fontSize: 58, fontWeight: 800, lineHeight: 1.05, letterSpacing: -1.6 }}>
          <span style={{ color: BLUE }}>BYD</span> now has {twiceText}{" "}
          <span style={{ color: TOYOTA_C }}>{"Toyota's"}</span> registrations
        </div>
        <div style={{ fontSize: 24, fontWeight: 500, color: MUTED, marginTop: 14, lineHeight: 1.3 }}>
          {D.metric}. BYD passed Toyota for No. 1 in {monthLabel(FLIP.month, true)}.
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          top: 344,
          left: IP,
          width: ICW,
          height: 416,
          background: WHITE,
          borderRadius: 24,
          border: `1.5px solid ${GRID}`,
        }}
      >
        <InfoChart w={ICW} h={416} />
      </div>

      <div
        style={{
          position: "absolute",
          top: 780,
          left: IP,
          width: ICW,
          height: 474,
          background: WHITE,
          borderRadius: 24,
          border: `1.5px solid ${GRID}`,
          padding: "22px 28px",
          boxSizing: "border-box",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", height: 34 }}>
          <div style={{ fontSize: 22, fontWeight: 700 }}>
            Top 10 makes, 12 months to {monthLabel(LATEST.month)}
          </div>
          <div style={{ fontSize: 18, fontWeight: 600, color: MUTED }}>Rank in {monthLabel(FIRST.month)}</div>
        </div>
        <div style={{ marginTop: 8 }}>
          {rows.map((e, k) => {
            const r0 = rankAt(FIRST, e.make);
            return (
              <div key={e.make} style={{ display: "flex", alignItems: "center", height: 40 }}>
                <div style={{ width: 36, fontSize: 20, fontWeight: 700, color: MUTED }}>{k + 1}</div>
                <div style={{ width: 200, fontSize: 22, fontWeight: 700 }}>{makeName(e.make)}</div>
                <div style={{ width: 540, display: "flex", alignItems: "center" }}>
                  <div
                    style={{
                      width: (420 * e.rolling12) / max,
                      height: 22,
                      background: colourFor(e.make),
                      borderRadius: 6,
                    }}
                  />
                  <div style={{ marginLeft: 10, fontSize: 22, fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                    {fmt(e.rolling12)}
                  </div>
                </div>
                <div
                  style={{
                    flex: 1,
                    textAlign: "right",
                    fontSize: 18,
                    fontWeight: 600,
                    color: r0 === null ? NEW_TEXT : MUTED,
                  }}
                >
                  {r0 === null ? "Not top 12" : `No. ${r0}`}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          top: 1284,
          left: IP,
          right: IP,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div style={{ fontSize: 22, fontWeight: 600, color: MUTED }}>Source: LTA</div>
        <div style={{ fontSize: 22, fontWeight: 700, color: BLUE }}>motormetrics.app</div>
      </div>
    </AbsoluteFill>
  );
};
