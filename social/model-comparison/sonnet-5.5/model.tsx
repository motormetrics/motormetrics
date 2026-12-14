import React from "react";
import {
  AbsoluteFill,
  Sequence,
  useCurrentFrame,
  useVideoConfig,
  interpolate,
  spring,
  staticFile,
} from "remotion";
import { loadFont } from "@remotion/fonts";
import data from "./data.json";

loadFont({ family: "Geist", url: staticFile("Geist-Medium.ttf"), weight: "500" });
loadFont({ family: "Geist", url: staticFile("Geist-SemiBold.ttf"), weight: "600" });
loadFont({ family: "Geist", url: staticFile("Geist-Bold.ttf"), weight: "700" });
loadFont({ family: "Geist", url: staticFile("Geist-ExtraBold.ttf"), weight: "800" });

/* ---------- palette ---------- */
const INK = "#062F5C";
const DEEP = "#0961BB";
const LIGHT = "#8DBBF0";
const MUTED = "#486985";
const BG = "#F4F8FC";
const WHITE = "#FFFFFF";
const RED = "#E5484D"; // Toyota (to tell makes apart)
const AMBER = "#F2A33A"; // Tesla (to tell makes apart)
const FONT = "Geist, sans-serif";

/* ---------- data helpers ---------- */
const months = data.months;
const N = months.length;
const first = months[0];
const last = months[N - 1];
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const fmt = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const nice = (make: string) => {
  if (make === "MERCEDES BENZ") return "Mercedes-Benz";
  if (["BYD", "BMW", "MG", "GAC"].includes(make)) return make;
  return make.charAt(0) + make.slice(1).toLowerCase();
};
const monthLong = (m: string) => {
  const [y, mm] = m.split("-");
  return `${MONTH_NAMES[parseInt(mm, 10) - 1]} ${y}`;
};
const monthShort = (m: string) => {
  const [y, mm] = m.split("-");
  return `${MONTH_NAMES[parseInt(mm, 10) - 1].slice(0, 3)} ${y}`;
};
const ord = (n: number) => {
  const s = n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10 > 3 ? 0 : n % 10];
  return `${n}${s}`;
};
const rankOf = (month: string, make: string): number | null => {
  const m = months.find((x) => x.month === month);
  if (!m) return null;
  const i = m.top.findIndex((t) => t.make === make);
  return i < 0 ? null : i + 1;
};
const makeColor = (make: string) =>
  make === "BYD" ? DEEP : make === "TOYOTA" ? RED : make === "TESLA" ? AMBER : LIGHT;

const bydOvertake = data.overtakes.find((o) => o.make === "BYD" && o.passed === "TOYOTA")!;
const byd = last.top.find((t) => t.make === "BYD")!;
const toyota = last.top.find((t) => t.make === "TOYOTA")!;
const tesla = last.top.find((t) => t.make === "TESLA")!;
const bydFirst = first.top.find((t) => t.make === "BYD")!;
const toyotaFirst = first.top.find((t) => t.make === "TOYOTA")!;
const teslaFirst = first.top.find((t) => t.make === "TESLA")!;

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

const inStyle = (frame: number, delay: number, dur = 18): React.CSSProperties => {
  const p = clamp((frame - delay) / dur);
  const e = 1 - Math.pow(1 - p, 3);
  return { opacity: p, transform: `translateY(${(1 - e) * 36}px)` };
};

const Wordmark: React.FC<{ size: number }> = ({ size }) => (
  <span style={{ fontFamily: FONT, fontWeight: 800, fontSize: size, color: INK, letterSpacing: -1 }}>
    Motor<span style={{ color: DEEP }}>Metrics</span>
  </span>
);

/* ---------- scene durations ---------- */
const D_A = 90;
const RACE_START = 12;
const RACE_STEP = 16;
const D_B = RACE_START + (N - 1) * RACE_STEP + 45;
const D_C = 150;
const D_D = 180;
const D_E = 150;
const D_F = 150;
const D_G = 120;
const starts: number[] = [];
{
  let acc = 0;
  [D_A, D_B, D_C, D_D, D_E, D_F, D_G].forEach((d) => {
    starts.push(acc);
    acc += d;
  });
}
export const durationInFrames = D_A + D_B + D_C + D_D + D_E + D_F + D_G;

/* ---------- shared video pieces ---------- */
const Scene: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const f = useCurrentFrame();
  const { durationInFrames: d } = useVideoConfig();
  const o = interpolate(f, [0, 8, d - 8, d], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  return <AbsoluteFill style={{ opacity: o }}>{children}</AbsoluteFill>;
};

const Kicker: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 34, color: MUTED, ...style }}>{children}</div>
);

const Chrome: React.FC = () => (
  <>
    <div
      style={{
        position: "absolute", top: 90, left: 60, right: 60,
        display: "flex", justifyContent: "space-between", alignItems: "center",
      }}
    >
      <Wordmark size={46} />
      <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 30, color: MUTED }}>motormetrics.app</div>
    </div>
    <div
      style={{
        position: "absolute", bottom: 250, left: 60,
        fontFamily: FONT, fontWeight: 600, fontSize: 28, color: MUTED,
      }}
    >
      Source: LTA
    </div>
  </>
);

/* ---------- Scene A: hook ---------- */
const SceneA: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Scene>
      <div style={{ position: "absolute", top: 380, left: 60, right: 60 }}>
        <div style={inStyle(f, 0)}>
          <Kicker>Singapore new car registrations by make</Kicker>
        </div>
        <div
          style={{
            ...inStyle(f, 8), fontFamily: FONT, fontWeight: 800, fontSize: 120,
            lineHeight: 1.02, color: INK, marginTop: 24, letterSpacing: -3,
          }}
        >
          BYD leads
        </div>
        <div
          style={{
            ...inStyle(f, 20), fontFamily: FONT, fontWeight: 800, fontSize: 250,
            color: DEEP, marginTop: 40, letterSpacing: -8, lineHeight: 1,
          }}
        >
          {fmt(byd.rolling12)}
        </div>
        <div
          style={{
            ...inStyle(f, 30), fontFamily: FONT, fontWeight: 600, fontSize: 42,
            color: INK, marginTop: 20, lineHeight: 1.25,
          }}
        >
          registrations in the 12 months to {monthLong(last.month)}
        </div>
        <div
          style={{
            ...inStyle(f, 44), fontFamily: FONT, fontWeight: 700, fontSize: 46,
            color: RED, marginTop: 60,
          }}
        >
          Toyota, 2nd: {fmt(toyota.rolling12)}
        </div>
      </div>
    </Scene>
  );
};

/* ---------- Scene B: race ---------- */
const allMakes = Array.from(new Set(months.flatMap((m) => m.top.map((t) => t.make))));
const rankIdx = (mi: number, make: string) => {
  const i = months[mi].top.findIndex((t) => t.make === make);
  return i < 0 ? 12.8 : i;
};
const valAt = (mi: number, make: string) => {
  const t = months[mi].top.find((x) => x.make === make);
  return t ? t.rolling12 : months[mi].top[months[mi].top.length - 1].rolling12;
};

const SceneB: React.FC = () => {
  const f = useCurrentFrame();
  const idxF = clamp((f - RACE_START) / RACE_STEP, 0, N - 1);
  const i0 = Math.floor(idxF);
  const i1 = Math.min(i0 + 1, N - 1);
  const fr = idxF - i0;
  const e = fr * fr * (3 - 2 * fr);
  const near = Math.min(N - 1, Math.round(idxF));
  const ROW = 90;
  const TOP = 450;
  const X0 = 290;
  const SCALE = 540 / 14000;
  return (
    <Scene>
      <div
        style={{
          position: "absolute", top: 220, left: 60, right: 60,
          display: "flex", justifyContent: "space-between", alignItems: "flex-end",
        }}
      >
        <div>
          <Kicker>Rolling 12-month registrations</Kicker>
          <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 56, color: INK, marginTop: 6, letterSpacing: -1 }}>
            Top 12 makes
          </div>
        </div>
        <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 64, color: DEEP, letterSpacing: -1 }}>
          {monthShort(months[near].month)}
        </div>
      </div>
      {allMakes.map((make) => {
        const ra = rankIdx(i0, make);
        const rb = rankIdx(i1, make);
        if (ra > 12 && rb > 12) return null;
        const r = lerp(ra, rb, e);
        const w = lerp(valAt(i0, make), valAt(i1, make), e) * SCALE;
        const op = clamp((11.9 - r) / 0.8);
        if (op <= 0) return null;
        const nearEntry = months[near].top.find((t) => t.make === make);
        const hl = make === "BYD" || make === "TOYOTA" || make === "TESLA";
        return (
          <div key={make} style={{ position: "absolute", left: 0, top: TOP + r * ROW, width: 1080, height: ROW, opacity: op }}>
            <div
              style={{
                position: "absolute", left: 50, top: 0, height: 64, width: 230,
                display: "flex", alignItems: "center",
                fontFamily: FONT, fontWeight: hl ? 800 : 600, fontSize: 32, color: INK,
              }}
            >
              {nice(make)}
            </div>
            <div
              style={{
                position: "absolute", left: X0, top: 0, height: 64,
                width: Math.max(4, w), background: makeColor(make), borderRadius: 10,
              }}
            />
            {nearEntry && (
              <div
                style={{
                  position: "absolute", left: X0 + Math.max(4, w) + 14, top: 0, height: 64,
                  display: "flex", alignItems: "center",
                  fontFamily: FONT, fontWeight: 700, fontSize: 32, color: INK,
                }}
              >
                {fmt(nearEntry.rolling12)}
              </div>
            )}
          </div>
        );
      })}
    </Scene>
  );
};

/* ---------- Scene C: overtake ---------- */
const SceneC: React.FC = () => {
  const f = useCurrentFrame();
  const g = clamp((f - 34) / 40);
  const ge = 1 - Math.pow(1 - g, 3);
  const maxW = 880;
  const sc = maxW / 9000;
  const rows = [
    { make: "BYD", v: bydOvertake.total, c: DEEP },
    { make: "TOYOTA", v: bydOvertake.otherTotal, c: RED },
  ];
  return (
    <Scene>
      <div style={{ position: "absolute", top: 300, left: 60, right: 60 }}>
        <div style={inStyle(f, 0)}>
          <Kicker>{monthLong(bydOvertake.month)}</Kicker>
        </div>
        <div
          style={{
            ...inStyle(f, 8), fontFamily: FONT, fontWeight: 800, fontSize: 112,
            color: INK, lineHeight: 1.02, marginTop: 14, letterSpacing: -3,
          }}
        >
          BYD passes Toyota
        </div>
        <div style={{ ...inStyle(f, 18), fontFamily: FONT, fontWeight: 600, fontSize: 40, color: MUTED, marginTop: 20 }}>
          BYD moves to {ord(bydOvertake.newRank)} in rolling 12-month registrations
        </div>
      </div>
      {rows.map((r, i) => (
        <div key={r.make} style={{ position: "absolute", left: 100, width: 880, top: 770 + i * 220, ...inStyle(f, 26 + i * 6) }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontFamily: FONT, color: INK, marginBottom: 14 }}>
            <span style={{ fontWeight: 800, fontSize: 48 }}>{nice(r.make)}</span>
            <span style={{ fontWeight: 800, fontSize: 56 }}>{fmt(r.v)}</span>
          </div>
          <div style={{ height: 96, width: r.v * sc * ge, background: r.c, borderRadius: 14 }} />
        </div>
      ))}
    </Scene>
  );
};

/* ---------- Scene D: line chart ---------- */
const part = (pts: [number, number][], p: number) => {
  const n = (pts.length - 1) * p;
  const k = Math.floor(n);
  const out = pts.slice(0, k + 1);
  if (k < pts.length - 1) {
    const [xa, ya] = pts[k];
    const [xb, yb] = pts[k + 1];
    const t = n - k;
    out.push([xa + (xb - xa) * t, ya + (yb - ya) * t]);
  }
  return out.map((q) => q.join(",")).join(" ");
};

const SceneD: React.FC = () => {
  const f = useCurrentFrame();
  const p = clamp((f - 16) / 90);
  const pe = p * p * (3 - 2 * p);
  const X0 = 110, X1 = 970, YB = 1320, H = 700, MAXV = 14000;
  const px = (i: number) => X0 + (i / (N - 1)) * (X1 - X0);
  const py = (v: number) => YB - (v / MAXV) * H;
  const bydPts: [number, number][] = months.map((m, i) => [px(i), py(valAt(i, "BYD"))]);
  const toyPts: [number, number][] = months.map((m, i) => [px(i), py(valAt(i, "TOYOTA"))]);
  const ci = months.findIndex((m) => m.month === bydOvertake.month);
  const showCross = pe >= ci / (N - 1);
  const labelOp = clamp((f - 105) / 15);
  const crossOp = clamp((f - (16 + 90 * 0.45)) / 12);
  const T: React.CSSProperties = { fontFamily: FONT };
  return (
    <Scene>
      <div style={{ position: "absolute", top: 250, left: 60, right: 60 }}>
        <div style={inStyle(f, 0)}>
          <Kicker>Rolling 12-month registrations</Kicker>
        </div>
        <div
          style={{
            ...inStyle(f, 6), fontFamily: FONT, fontWeight: 800, fontSize: 84,
            color: INK, lineHeight: 1.04, marginTop: 10, letterSpacing: -2,
          }}
        >
          BYD pulls away from Toyota
        </div>
      </div>
      <svg width={1080} height={1920} style={{ position: "absolute", left: 0, top: 0 }}>
        <line x1={X0} x2={X1} y1={YB} y2={YB} stroke={LIGHT} strokeWidth={3} />
        <line x1={X0} x2={X1} y1={py(7000)} y2={py(7000)} stroke="#DCE7F3" strokeWidth={2} />
        <line x1={X0} x2={X1} y1={py(14000)} y2={py(14000)} stroke="#DCE7F3" strokeWidth={2} />
        <text x={X0} y={YB + 50} style={{ ...T, fontWeight: 600, fontSize: 28 }} fill={MUTED}>
          {monthShort(first.month)}
        </text>
        <text x={X1} y={YB + 50} textAnchor="end" style={{ ...T, fontWeight: 600, fontSize: 28 }} fill={MUTED}>
          {monthShort(last.month)}
        </text>
        {showCross && (
          <g opacity={crossOp}>
            <line x1={px(ci)} x2={px(ci)} y1={py(bydOvertake.total)} y2={YB} stroke={INK} strokeWidth={2} strokeDasharray="8 8" />
            <text x={px(ci)} y={1130} textAnchor="middle" style={{ ...T, fontWeight: 800, fontSize: 30 }} fill={INK}>
              {monthShort(bydOvertake.month)}
            </text>
            <text x={px(ci)} y={1168} textAnchor="middle" style={{ ...T, fontWeight: 600, fontSize: 28 }} fill={MUTED}>
              BYD passes Toyota
            </text>
          </g>
        )}
        <polyline points={part(toyPts, pe)} fill="none" stroke={RED} strokeWidth={10} strokeLinecap="round" strokeLinejoin="round" />
        <polyline points={part(bydPts, pe)} fill="none" stroke={DEEP} strokeWidth={12} strokeLinecap="round" strokeLinejoin="round" />
        <g opacity={labelOp}>
          <text x={X0} y={py(bydFirst.rolling12) + 50} style={{ ...T, fontWeight: 800, fontSize: 40 }} fill={DEEP}>
            {fmt(bydFirst.rolling12)}
          </text>
          <text x={X0} y={py(toyotaFirst.rolling12) - 24} style={{ ...T, fontWeight: 800, fontSize: 40 }} fill={RED}>
            {fmt(toyotaFirst.rolling12)}
          </text>
          <text x={X1} y={py(byd.rolling12) - 28} textAnchor="end" style={{ ...T, fontWeight: 800, fontSize: 50 }} fill={DEEP}>
            BYD {fmt(byd.rolling12)}
          </text>
          <text x={X1} y={py(toyota.rolling12) + 62} textAnchor="end" style={{ ...T, fontWeight: 800, fontSize: 50 }} fill={RED}>
            Toyota {fmt(toyota.rolling12)}
          </text>
        </g>
      </svg>
    </Scene>
  );
};

/* ---------- Scene E: Tesla ---------- */
const teslaPasses = (() => {
  const byMonth: Record<string, string[]> = {};
  data.overtakes
    .filter((o) => o.make === "TESLA" && o.month > first.month)
    .forEach((o) => {
      (byMonth[o.month] = byMonth[o.month] || []).push(nice(o.passed));
    });
  return Object.keys(byMonth)
    .sort()
    .map((m) => `${monthLong(m)}: passed ${byMonth[m].join(" and ")}`);
})();

const SceneE: React.FC = () => {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s2 = spring({ frame: f - 40, fps, config: { damping: 14 } });
  const cards = [
    { month: first.month, rank: rankOf(first.month, "TESLA")!, v: teslaFirst.rolling12, delay: 22, hot: false },
    { month: last.month, rank: rankOf(last.month, "TESLA")!, v: tesla.rolling12, delay: 40, hot: true },
  ];
  return (
    <Scene>
      <div style={{ position: "absolute", top: 300, left: 60, right: 60 }}>
        <div style={inStyle(f, 0)}>
          <Kicker>Biggest climber in the top 6</Kicker>
        </div>
        <div
          style={{
            ...inStyle(f, 8), fontFamily: FONT, fontWeight: 800, fontSize: 112,
            color: INK, lineHeight: 1.02, marginTop: 14, letterSpacing: -3,
          }}
        >
          Tesla rises from {ord(cards[0].rank)} to {ord(cards[1].rank)}
        </div>
      </div>
      <div style={{ position: "absolute", top: 780, left: 60, right: 60, display: "flex", gap: 30 }}>
        {cards.map((c, i) => (
          <div
            key={i}
            style={{
              flex: 1, background: WHITE, borderRadius: 28, padding: "36px 30px",
              border: `4px solid ${c.hot ? AMBER : "#DCE7F3"}`,
              ...inStyle(f, c.delay),
              transform: c.hot ? `scale(${0.92 + 0.08 * s2})` : inStyle(f, c.delay).transform,
            }}
          >
            <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 32, color: MUTED }}>{monthLong(c.month)}</div>
            <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 130, color: c.hot ? AMBER : INK, letterSpacing: -4, marginTop: 10 }}>
              {ord(c.rank)}
            </div>
            <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 60, color: INK, letterSpacing: -1 }}>{fmt(c.v)}</div>
            <div style={{ fontFamily: FONT, fontWeight: 600, fontSize: 28, color: MUTED }}>registrations</div>
          </div>
        ))}
      </div>
      <div style={{ position: "absolute", top: 1230, left: 60, right: 60 }}>
        {teslaPasses.map((t, i) => (
          <div key={i} style={{ ...inStyle(f, 70 + i * 10), fontFamily: FONT, fontWeight: 600, fontSize: 34, color: INK, marginBottom: 12 }}>
            {t}
          </div>
        ))}
      </div>
    </Scene>
  );
};

/* ---------- Scene F: new names ---------- */
const newcomers = last.top
  .map((t, i) => ({ ...t, rank: i + 1 }))
  .filter((t) => !first.top.some((x) => x.make === t.make));

const SceneF: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Scene>
      <div style={{ position: "absolute", top: 290, left: 60, right: 60 }}>
        <div style={inStyle(f, 0)}>
          <Kicker>Not in the {monthLong(first.month)} top 12</Kicker>
        </div>
        <div
          style={{
            ...inStyle(f, 8), fontFamily: FONT, fontWeight: 800, fontSize: 100,
            color: INK, lineHeight: 1.04, marginTop: 14, letterSpacing: -3,
          }}
        >
          New names in the top 12
        </div>
      </div>
      <div style={{ position: "absolute", top: 640, left: 60, right: 60 }}>
        {newcomers.map((n, i) => (
          <div
            key={n.make}
            style={{
              ...inStyle(f, 20 + i * 9), height: 124, marginBottom: 20, background: WHITE,
              borderRadius: 24, display: "flex", alignItems: "center", padding: "0 34px",
              border: "3px solid #DCE7F3",
            }}
          >
            <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 48, color: DEEP, width: 120 }}>{ord(n.rank)}</div>
            <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 52, color: INK, flex: 1 }}>{nice(n.make)}</div>
            <div style={{ fontFamily: FONT, fontWeight: 800, fontSize: 52, color: INK }}>{fmt(n.rolling12)}</div>
          </div>
        ))}
        <div style={{ ...inStyle(f, 80), fontFamily: FONT, fontWeight: 600, fontSize: 28, color: MUTED }}>
          Rolling 12-month registrations, {monthLong(last.month)}
        </div>
      </div>
    </Scene>
  );
};

/* ---------- Scene G: outro ---------- */
const SceneG: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <Scene>
      <div style={{ position: "absolute", top: 560, left: 60, right: 60, textAlign: "center" }}>
        <div style={inStyle(f, 0)}>
          <Wordmark size={130} />
        </div>
        <div style={{ ...inStyle(f, 12), fontFamily: FONT, fontWeight: 700, fontSize: 52, color: DEEP, marginTop: 20 }}>
          motormetrics.app
        </div>
        <div style={{ ...inStyle(f, 24), fontFamily: FONT, fontWeight: 600, fontSize: 40, color: INK, marginTop: 90, lineHeight: 1.3 }}>
          Full makes ranking: link in bio
        </div>
        <div style={{ ...inStyle(f, 34), fontFamily: FONT, fontWeight: 600, fontSize: 30, color: MUTED, marginTop: 24 }}>
          Rolling 12-month new car registrations by make, Singapore
        </div>
      </div>
    </Scene>
  );
};

/* ---------- Video ---------- */
export const Video: React.FC = () => (
  <AbsoluteFill style={{ background: BG }}>
    <Sequence from={starts[0]} durationInFrames={D_A}><SceneA /></Sequence>
    <Sequence from={starts[1]} durationInFrames={D_B}><SceneB /></Sequence>
    <Sequence from={starts[2]} durationInFrames={D_C}><SceneC /></Sequence>
    <Sequence from={starts[3]} durationInFrames={D_D}><SceneD /></Sequence>
    <Sequence from={starts[4]} durationInFrames={D_E}><SceneE /></Sequence>
    <Sequence from={starts[5]} durationInFrames={D_F}><SceneF /></Sequence>
    <Sequence from={starts[6]} durationInFrames={D_G}><SceneG /></Sequence>
    <Chrome />
  </AbsoluteFill>
);

/* ---------- Infographic ---------- */
export const Infographic: React.FC = () => {
  const ROW = 66;
  const TOP = 345;
  const X0 = 330;
  const SC = 440 / byd.rolling12;
  return (
    <AbsoluteFill style={{ background: BG, fontFamily: FONT }}>
      <div style={{ position: "absolute", top: 50, left: 60, right: 60, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <Wordmark size={40} />
        <div style={{ fontWeight: 600, fontSize: 26, color: MUTED }}>motormetrics.app</div>
      </div>
      <div style={{ position: "absolute", top: 120, left: 60, right: 60 }}>
        <div style={{ fontWeight: 800, fontSize: 56, color: INK, lineHeight: 1.06, letterSpacing: -1.5 }}>
          BYD leads Singapore's new car registrations by a widening margin
        </div>
        <div style={{ fontWeight: 600, fontSize: 26, color: MUTED, marginTop: 14 }}>
          Rolling 12-month registrations by make, 12 months to {monthLong(last.month)}
        </div>
      </div>
      <div style={{ position: "absolute", top: TOP - 34, left: 60, fontWeight: 700, fontSize: 22, color: MUTED }}>Make</div>
      <div style={{ position: "absolute", top: TOP - 34, right: 50, width: 150, textAlign: "center", fontWeight: 700, fontSize: 22, color: MUTED }}>
        {monthShort(first.month)} rank
      </div>
      {last.top.map((t, i) => {
        const was = rankOf(first.month, t.make);
        const w = t.rolling12 * SC;
        const hl = t.make === "BYD" || t.make === "TOYOTA" || t.make === "TESLA";
        return (
          <div key={t.make} style={{ position: "absolute", top: TOP + i * ROW, left: 0, width: 1080, height: ROW }}>
            <div style={{ position: "absolute", left: 60, top: 0, height: 52, display: "flex", alignItems: "center", fontWeight: 800, fontSize: 28, color: DEEP, width: 50 }}>
              {i + 1}
            </div>
            <div style={{ position: "absolute", left: 112, top: 0, height: 52, width: 210, display: "flex", alignItems: "center", fontWeight: hl ? 800 : 600, fontSize: 28, color: INK }}>
              {nice(t.make)}
            </div>
            <div style={{ position: "absolute", left: X0, top: 0, height: 52, width: w, background: makeColor(t.make), borderRadius: 8 }} />
            <div style={{ position: "absolute", left: X0 + w + 12, top: 0, height: 52, display: "flex", alignItems: "center", fontWeight: 800, fontSize: 28, color: INK }}>
              {fmt(t.rolling12)}
            </div>
            <div
              style={{
                position: "absolute", right: 50, top: 0, height: 52, width: 150,
                display: "flex", alignItems: "center", justifyContent: "center",
                fontWeight: 700, fontSize: 26, color: was ? MUTED : DEEP,
              }}
            >
              {was ? ord(was) : "New"}
            </div>
          </div>
        );
      })}
      <div
        style={{
          position: "absolute", top: 1160, left: 60, right: 60, background: WHITE,
          border: "3px solid #DCE7F3", borderRadius: 20, padding: "20px 28px",
        }}
      >
        <div style={{ fontWeight: 800, fontSize: 30, color: INK }}>
          {monthLong(bydOvertake.month)}: BYD passes Toyota
        </div>
        <div style={{ fontWeight: 600, fontSize: 26, color: MUTED, marginTop: 6 }}>
          BYD {fmt(bydOvertake.total)}, Toyota {fmt(bydOvertake.otherTotal)}. By {monthLong(last.month)}: BYD {fmt(byd.rolling12)}, Toyota {fmt(toyota.rolling12)}.
        </div>
      </div>
      <div
        style={{
          position: "absolute", bottom: 36, left: 60, right: 60,
          display: "flex", justifyContent: "space-between", fontWeight: 600, fontSize: 24, color: MUTED,
        }}
      >
        <span>Source: LTA</span>
        <span>Full makes ranking: motormetrics.app</span>
      </div>
    </AbsoluteFill>
  );
};
