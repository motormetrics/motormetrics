import React from "react";
import {
  AbsoluteFill,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import {loadFont} from "@remotion/fonts";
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

const FONT = "Geist, sans-serif";
const C = {
  ink: "#062F5C",
  blue: "#0961BB",
  lightBlue: "#8DBBF0",
  muted: "#486985",
  paper: "#F4F7FB",
  white: "#FFFFFF",
  line: "#D9E5F0",
  track: "#E7EFF7",
  tesla: "#D96C47",
  teslaPale: "#FBEFEA",
  other: "#B6CDE3",
};

const CLAMP = {
  extrapolateLeft: "clamp",
  extrapolateRight: "clamp",
} as const;

const card: React.CSSProperties = {
  background: C.white,
  border: `1px solid ${C.line}`,
  borderRadius: 28,
  boxShadow: "0 14px 40px rgba(6,47,92,0.06)",
};

const numberFormatter = new Intl.NumberFormat("en-GB");
const formatNumber = (value: number) => numberFormatter.format(value);

const shortMonths = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
const longMonths = [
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

const monthText = (month: string, long = false) => {
  const [year, monthNumber] = month.split("-");
  const names = long ? longMonths : shortMonths;
  return `${names[Number(monthNumber) - 1]} ${year}`;
};

const makeName = (make: string) => {
  const special: Record<string, string> = {
    BYD: "BYD",
    BMW: "BMW",
    MG: "MG",
    GAC: "GAC",
    "MERCEDES BENZ": "Mercedes-Benz",
  };
  if (special[make]) {
    return special[make];
  }
  return make
    .toLowerCase()
    .split(" ")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

type MonthEntry = (typeof data.months)[number];

const first = data.months[0]!;
const latest = data.months[data.months.length - 1]!;

const getTotal = (month: MonthEntry, make: string) => {
  const entry = month.top.find((item) => item.make === make);
  if (!entry) {
    throw new Error(`${make} is missing from ${month.month}`);
  }
  return entry.rolling12;
};

const getRank = (month: MonthEntry, make: string) => {
  const index = month.top.findIndex((item) => item.make === make);
  if (index < 0) {
    throw new Error(`${make} is missing from ${month.month}`);
  }
  return index + 1;
};

const bydOvertake = data.overtakes.find(
  (item) => item.make === "BYD" && item.passed === "TOYOTA",
)!;
const teslaOvertake = data.overtakes.find(
  (item) => item.make === "TESLA" && item.passed === "BMW",
)!;

const makeColour = (make: string) => {
  if (make === "BYD") {
    return C.blue;
  }
  if (make === "TOYOTA") {
    return C.lightBlue;
  }
  if (make === "TESLA") {
    return C.tesla;
  }
  return C.other;
};

const Wordmark: React.FC<{size?: number}> = ({size = 34}) => (
  <div style={{display: "flex", alignItems: "center", gap: 13}}>
    <svg width={size * 1.22} height={size * 1.22} viewBox="0 0 44 44">
      <rect width="44" height="44" rx="12" fill={C.blue} />
      <path
        d="M9 29L17 20L23 25L35 12"
        fill="none"
        stroke="white"
        strokeWidth="3.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="35" cy="12" r="3" fill={C.lightBlue} />
    </svg>
    <span
      style={{
        color: C.ink,
        fontSize: size,
        fontWeight: 800,
        letterSpacing: -1.2,
      }}
    >
      MotorMetrics
    </span>
  </div>
);

const BrandHeader: React.FC = () => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      justifyContent: "space-between",
    }}
  >
    <Wordmark />
    <div style={{color: C.muted, fontSize: 23, fontWeight: 600}}>
      motormetrics.app
    </div>
  </div>
);

const SourceFooter: React.FC = () => (
  <div
    style={{
      position: "absolute",
      left: 56,
      right: 56,
      bottom: 34,
      borderTop: `1px solid ${C.line}`,
      paddingTop: 18,
      display: "flex",
      justifyContent: "space-between",
      color: C.muted,
      fontSize: 20,
      fontWeight: 500,
      zIndex: 20,
      background: C.paper,
    }}
  >
    <span style={{fontWeight: 700, color: C.ink}}>Source: LTA</span>
    <span>Rolling 12 months to {monthText(latest.month)}</span>
  </div>
);

const Scene: React.FC<{children: React.ReactNode}> = ({children}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const entrance = spring({
    frame,
    fps,
    config: {damping: 20, stiffness: 110, mass: 0.85},
  });
  return (
    <AbsoluteFill
      style={{
        padding: "158px 56px 124px",
        opacity: interpolate(frame, [0, 8], [0, 1], CLAMP),
        transform: `translateY(${interpolate(entrance, [0, 1], [22, 0])}px)`,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

const Reveal: React.FC<{
  children: React.ReactNode;
  delay?: number;
  style?: React.CSSProperties;
}> = ({children, delay = 0, style}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const progress = spring({
    frame: Math.max(0, frame - delay),
    fps,
    config: {damping: 18, stiffness: 125, mass: 0.8},
  });
  return (
    <div
      style={{
        ...style,
        opacity: interpolate(frame, [delay, delay + 8], [0, 1], CLAMP),
        transform: `translateY(${interpolate(progress, [0, 1], [26, 0])}px)`,
      }}
    >
      {children}
    </div>
  );
};

const SectionTitle: React.FC<{
  kicker: string;
  title: string;
  subtitle?: string;
}> = ({kicker, title, subtitle}) => (
  <div>
    <div
      style={{
        color: C.blue,
        fontSize: 22,
        lineHeight: 1.2,
        fontWeight: 800,
        letterSpacing: 2.6,
      }}
    >
      {kicker}
    </div>
    <div
      style={{
        marginTop: 17,
        color: C.ink,
        fontSize: 70,
        lineHeight: 1.06,
        fontWeight: 800,
        letterSpacing: -3,
        whiteSpace: "pre-line",
      }}
    >
      {title}
    </div>
    {subtitle ? (
      <div
        style={{
          marginTop: 20,
          color: C.muted,
          fontSize: 27,
          lineHeight: 1.4,
          fontWeight: 500,
        }}
      >
        {subtitle}
      </div>
    ) : null}
  </div>
);

const DuoChart: React.FC<{progress?: number}> = ({progress = 1}) => {
  const byd = data.months.map((month) => getTotal(month, "BYD"));
  const toyota = data.months.map((month) => getTotal(month, "TOYOTA"));
  const maximum = Math.max(...byd, ...toyota);
  const reveal = Math.max(0, Math.min(1, progress));

  const width = 920;
  const height = 330;
  const left = 26;
  const right = 894;
  const top = 42;
  const bottom = 284;
  const x = (index: number) =>
    left + (index * (right - left)) / (data.months.length - 1);
  const y = (value: number) =>
    bottom - (value / maximum) * (bottom - top);

  const bydPoints = byd.map((value, index) => [x(index), y(value)]);
  const toyotaPoints = toyota.map((value, index) => [x(index), y(value)]);
  const linePath = (points: number[][]) =>
    points
      .map(
        ([px, py], index) =>
          `${index === 0 ? "M" : "L"}${px.toFixed(2)},${py.toFixed(2)}`,
      )
      .join(" ");
  const bydArea = `${linePath(bydPoints)} L${right},${bottom} L${left},${bottom} Z`;
  const overtakeIndex = data.months.findIndex(
    (month) => month.month === bydOvertake.month,
  );
  const overtakeProgress = overtakeIndex / (data.months.length - 1);
  const overtakeX = x(overtakeIndex);
  const endOpacity = interpolate(reveal, [0.94, 1], [0, 1], CLAMP);

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      style={{display: "block", width: "100%", overflow: "visible"}}
    >
      <defs>
        <linearGradient id="bydAreaGradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={C.blue} stopOpacity="0.22" />
          <stop offset="100%" stopColor={C.blue} stopOpacity="0" />
        </linearGradient>
      </defs>

      {[0.25, 0.5, 0.75, 1].map((fraction) => {
        const gridY = bottom - fraction * (bottom - top);
        return (
          <line
            key={fraction}
            x1={left}
            x2={right}
            y1={gridY}
            y2={gridY}
            stroke={C.line}
            strokeWidth="1"
          />
        );
      })}
      <line
        x1={left}
        x2={right}
        y1={bottom}
        y2={bottom}
        stroke={C.lightBlue}
        strokeWidth="2"
      />

      <path d={bydArea} fill="url(#bydAreaGradient)" opacity={reveal} />

      <path
        d={linePath(toyotaPoints)}
        fill="none"
        stroke={C.lightBlue}
        strokeWidth="7"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength="1"
        strokeDasharray="1"
        strokeDashoffset={1 - reveal}
      />
      <path
        d={linePath(bydPoints)}
        fill="none"
        stroke={C.blue}
        strokeWidth="8"
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength="1"
        strokeDasharray="1"
        strokeDashoffset={1 - reveal}
      />

      <g opacity={reveal >= overtakeProgress ? 1 : 0}>
        <line
          x1={overtakeX}
          x2={overtakeX}
          y1={top}
          y2={bottom}
          stroke={C.ink}
          strokeWidth="2"
          strokeDasharray="6 8"
          opacity="0.42"
        />
        <rect
          x={overtakeX - 8}
          y="8"
          width="124"
          height="28"
          rx="14"
          fill={C.ink}
        />
        <text
          x={overtakeX + 54}
          y="28"
          textAnchor="middle"
          fill={C.white}
          fontFamily={FONT}
          fontSize="17"
          fontWeight="700"
          letterSpacing="1"
        >
          {monthText(bydOvertake.month).toUpperCase()}
        </text>
        <circle
          cx={overtakeX}
          cy={y(byd[overtakeIndex])}
          r="9"
          fill={C.blue}
          stroke={C.white}
          strokeWidth="4"
        />
        <circle
          cx={overtakeX}
          cy={y(toyota[overtakeIndex])}
          r="8"
          fill={C.lightBlue}
          stroke={C.white}
          strokeWidth="4"
        />
      </g>

      <text
        x={left}
        y={y(toyota[0]) - 17}
        fill={C.muted}
        fontFamily={FONT}
        fontSize="22"
        fontWeight="700"
      >
        {formatNumber(toyota[0])}
      </text>
      <text
        x={left}
        y={y(byd[0]) + 34}
        fill={C.blue}
        fontFamily={FONT}
        fontSize="22"
        fontWeight="700"
      >
        {formatNumber(byd[0])}
      </text>

      <g opacity={endOpacity}>
        <circle
          cx={right}
          cy={y(byd[byd.length - 1])}
          r="9"
          fill={C.blue}
          stroke={C.white}
          strokeWidth="4"
        />
        <circle
          cx={right}
          cy={y(toyota[toyota.length - 1])}
          r="9"
          fill={C.lightBlue}
          stroke={C.white}
          strokeWidth="4"
        />
        <text
          x={right - 4}
          y={y(byd[byd.length - 1]) - 18}
          textAnchor="end"
          fill={C.blue}
          fontFamily={FONT}
          fontSize="25"
          fontWeight="800"
        >
          BYD {formatNumber(byd[byd.length - 1])}
        </text>
        <text
          x={right - 4}
          y={y(toyota[toyota.length - 1]) + 38}
          textAnchor="end"
          fill={C.muted}
          fontFamily={FONT}
          fontSize="23"
          fontWeight="700"
        >
          Toyota {formatNumber(toyota[toyota.length - 1])}
        </text>
      </g>

      <text
        x={left}
        y="322"
        fill={C.muted}
        fontFamily={FONT}
        fontSize="18"
        fontWeight="600"
      >
        {monthText(first.month)}
      </text>
      <text
        x={right}
        y="322"
        textAnchor="end"
        fill={C.muted}
        fontFamily={FONT}
        fontSize="18"
        fontWeight="600"
      >
        {monthText(latest.month)}
      </text>
    </svg>
  );
};

const IntroScene: React.FC = () => (
  <Scene>
    <div style={{marginTop: 54}}>
      <SectionTitle
        kicker={`SINGAPORE · ${monthText(first.month).toUpperCase()} — ${monthText(
          latest.month,
        ).toUpperCase()}`}
        title={"BYD took the lead.\nThen pulled away."}
        subtitle="Rolling 12-month new car registrations by make"
      />
    </div>

    <Reveal delay={16} style={{...card, marginTop: 54, padding: "38px 40px"}}>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <div style={{fontSize: 42, fontWeight: 800, color: C.blue}}>BYD</div>
        <div
          style={{
            padding: "10px 17px",
            borderRadius: 999,
            background: "#E9F2FC",
            color: C.blue,
            fontSize: 20,
            fontWeight: 800,
            letterSpacing: 1.3,
          }}
        >
          LATEST ROLLING TOTAL
        </div>
      </div>
      <div
        style={{
          marginTop: 16,
          color: C.ink,
          fontSize: 126,
          lineHeight: 1,
          fontWeight: 800,
          letterSpacing: -6,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {formatNumber(getTotal(latest, "BYD"))}
      </div>
      <div
        style={{
          marginTop: 20,
          color: C.muted,
          fontSize: 27,
          lineHeight: 1.4,
        }}
      >
        registrations in the 12 months ending {monthText(latest.month)}
      </div>
      <div
        style={{
          marginTop: 32,
          paddingTop: 28,
          borderTop: `1px solid ${C.line}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div>
          <div
            style={{
              color: C.muted,
              fontSize: 19,
              fontWeight: 700,
              letterSpacing: 1.4,
            }}
          >
            {monthText(first.month).toUpperCase()}
          </div>
          <div
            style={{
              marginTop: 5,
              color: C.ink,
              fontSize: 43,
              fontWeight: 700,
            }}
          >
            {formatNumber(getTotal(first, "BYD"))}
          </div>
        </div>
        <div style={{color: C.lightBlue, fontSize: 52, fontWeight: 700}}>→</div>
        <div style={{textAlign: "right"}}>
          <div
            style={{
              color: C.muted,
              fontSize: 19,
              fontWeight: 700,
              letterSpacing: 1.4,
            }}
          >
            {monthText(latest.month).toUpperCase()}
          </div>
          <div
            style={{
              marginTop: 5,
              color: C.blue,
              fontSize: 43,
              fontWeight: 800,
            }}
          >
            {formatNumber(getTotal(latest, "BYD"))}
          </div>
        </div>
      </div>
    </Reveal>
  </Scene>
);

const OvertakeScene: React.FC = () => {
  const frame = useCurrentFrame();
  const chartProgress = interpolate(frame, [8, 112], [0, 1], CLAMP);
  return (
    <Scene>
      <SectionTitle
        kicker="THE OVERTAKE"
        title={`${monthText(bydOvertake.month, true)} changed\nthe No. ${
          bydOvertake.newRank
        }.`}
        subtitle={`Rolling 12-month registrations · ${monthText(
          first.month,
        )} to ${monthText(latest.month)}`}
      />

      <div style={{...card, marginTop: 36, padding: "28px 28px 18px"}}>
        <div
          style={{
            display: "flex",
            gap: 32,
            alignItems: "center",
            padding: "0 6px 12px",
          }}
        >
          {[
            {name: "BYD", colour: C.blue},
            {name: "Toyota", colour: C.lightBlue},
          ].map((item) => (
            <div
              key={item.name}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                color: C.ink,
                fontSize: 25,
                fontWeight: 700,
              }}
            >
              <span
                style={{
                  width: 17,
                  height: 17,
                  borderRadius: 99,
                  background: item.colour,
                }}
              />
              {item.name}
            </div>
          ))}
        </div>
        <DuoChart progress={chartProgress} />
      </div>

      <Reveal
        delay={54}
        style={{
          marginTop: 28,
          borderRadius: 26,
          padding: "28px 32px",
          background: C.ink,
          color: C.white,
        }}
      >
        <div
          style={{
            color: C.lightBlue,
            fontSize: 20,
            fontWeight: 800,
            letterSpacing: 2,
          }}
        >
          {monthText(bydOvertake.month).toUpperCase()} · BYD TOOK NO.{" "}
          {bydOvertake.newRank}
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "space-between",
            marginTop: 17,
          }}
        >
          <div>
            <div style={{fontSize: 25, fontWeight: 600}}>BYD</div>
            <div style={{fontSize: 53, lineHeight: 1.1, fontWeight: 800}}>
              {formatNumber(bydOvertake.total)}
            </div>
          </div>
          <div
            style={{
              color: C.lightBlue,
              fontSize: 24,
              fontWeight: 600,
              paddingBottom: 8,
            }}
          >
            passed
          </div>
          <div style={{textAlign: "right"}}>
            <div style={{fontSize: 25, fontWeight: 600}}>Toyota</div>
            <div style={{fontSize: 53, lineHeight: 1.1, fontWeight: 800}}>
              {formatNumber(bydOvertake.otherTotal)}
            </div>
          </div>
        </div>
      </Reveal>
    </Scene>
  );
};

const LeadScene: React.FC = () => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const animated = spring({
    frame,
    fps,
    config: {damping: 20, stiffness: 90},
  });
  const progress = Math.min(1, animated);
  const bydLatest = getTotal(latest, "BYD");
  const toyotaLatest = getTotal(latest, "TOYOTA");

  const rows = [
    {make: "BYD", value: bydLatest, colour: C.blue, ratio: 1},
    {
      make: "Toyota",
      value: toyotaLatest,
      colour: C.lightBlue,
      ratio: toyotaLatest / bydLatest,
    },
  ];

  return (
    <Scene>
      <SectionTitle
        kicker={`THE LATEST PICTURE · ${monthText(latest.month).toUpperCase()}`}
        title={"More than double\nToyota’s latest total."}
        subtitle="Rolling 12-month new car registrations"
      />

      <div style={{...card, marginTop: 42, padding: "34px 36px 38px"}}>
        {rows.map((row, index) => (
          <div key={row.make} style={{marginTop: index === 0 ? 0 : 38}}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-end",
              }}
            >
              <div style={{fontSize: 37, fontWeight: 800, color: C.ink}}>
                {row.make}
              </div>
              <div
                style={{
                  fontSize: 47,
                  fontWeight: 800,
                  color: index === 0 ? C.blue : C.ink,
                  fontVariantNumeric: "tabular-nums",
                }}
              >
                {formatNumber(row.value)}
              </div>
            </div>
            <div
              style={{
                height: 66,
                marginTop: 15,
                borderRadius: 16,
                background: C.track,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  width: `${row.ratio * progress * 100}%`,
                  height: "100%",
                  borderRadius: 16,
                  background: row.colour,
                }}
              />
            </div>
          </div>
        ))}
      </div>

      <Reveal
        delay={28}
        style={{
          marginTop: 32,
          padding: "30px 34px",
          borderRadius: 26,
          background: "#E7F1FC",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div>
          <div
            style={{
              color: C.muted,
              fontSize: 19,
              fontWeight: 700,
              letterSpacing: 1.4,
            }}
          >
            BYD · {monthText(first.month).toUpperCase()}
          </div>
          <div
            style={{
              marginTop: 8,
              color: C.ink,
              fontSize: 46,
              fontWeight: 800,
            }}
          >
            {formatNumber(getTotal(first, "BYD"))}
          </div>
        </div>
        <div style={{fontSize: 44, color: C.blue}}>→</div>
        <div style={{textAlign: "right"}}>
          <div
            style={{
              color: C.muted,
              fontSize: 19,
              fontWeight: 700,
              letterSpacing: 1.4,
            }}
          >
            BYD · {monthText(latest.month).toUpperCase()}
          </div>
          <div
            style={{
              marginTop: 8,
              color: C.blue,
              fontSize: 46,
              fontWeight: 800,
            }}
          >
            {formatNumber(bydLatest)}
          </div>
        </div>
      </Reveal>
    </Scene>
  );
};

const TeslaScene: React.FC = () => (
  <Scene>
    <SectionTitle
      kicker="THE OTHER BIG CLIMB"
      title={"Tesla went from\nsixth to third."}
      subtitle="A new No. 3 in the rolling 12-month ranking"
    />

    <div style={{display: "flex", gap: 24, marginTop: 42}}>
      {[
        {
          month: first,
          background: C.white,
          valueColour: C.ink,
        },
        {
          month: latest,
          background: C.teslaPale,
          valueColour: C.tesla,
        },
      ].map(({month, background, valueColour}, index) => (
        <Reveal
          key={month.month}
          delay={index * 10}
          style={{
            ...card,
            flex: 1,
            background,
            padding: "30px 28px",
          }}
        >
          <div
            style={{
              color: C.muted,
              fontSize: 19,
              fontWeight: 800,
              letterSpacing: 1.2,
            }}
          >
            {monthText(month.month).toUpperCase()}
          </div>
          <div
            style={{
              marginTop: 15,
              color: C.ink,
              fontSize: 29,
              fontWeight: 700,
            }}
          >
            No. {getRank(month, "TESLA")}
          </div>
          <div
            style={{
              marginTop: 15,
              color: valueColour,
              fontSize: 52,
              fontWeight: 800,
              letterSpacing: -2,
            }}
          >
            {formatNumber(getTotal(month, "TESLA"))}
          </div>
          <div style={{marginTop: 8, color: C.muted, fontSize: 21}}>
            registrations
          </div>
        </Reveal>
      ))}
    </div>

    <Reveal
      delay={24}
      style={{
        ...card,
        marginTop: 30,
        padding: "32px 34px",
        borderLeft: `9px solid ${C.tesla}`,
      }}
    >
      <div
        style={{
          color: C.tesla,
          fontSize: 20,
          fontWeight: 800,
          letterSpacing: 1.8,
        }}
      >
        {monthText(teslaOvertake.month).toUpperCase()} · TESLA PASSED BMW
      </div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-end",
          marginTop: 22,
        }}
      >
        <div>
          <div style={{fontSize: 26, fontWeight: 700, color: C.ink}}>Tesla</div>
          <div
            style={{
              fontSize: 49,
              fontWeight: 800,
              color: C.tesla,
            }}
          >
            {formatNumber(teslaOvertake.total)}
          </div>
        </div>
        <div style={{fontSize: 25, color: C.muted, paddingBottom: 9}}>vs</div>
        <div style={{textAlign: "right"}}>
          <div style={{fontSize: 26, fontWeight: 700, color: C.ink}}>BMW</div>
          <div
            style={{
              fontSize: 49,
              fontWeight: 800,
              color: C.ink,
            }}
          >
            {formatNumber(teslaOvertake.otherTotal)}
          </div>
        </div>
      </div>
    </Reveal>

    <Reveal
      delay={38}
      style={{...card, marginTop: 30, padding: "27px 32px"}}
    >
      <div
        style={{
          color: C.muted,
          fontSize: 19,
          fontWeight: 800,
          letterSpacing: 1.5,
          marginBottom: 16,
        }}
      >
        {monthText(latest.month).toUpperCase()} · TOP THREE
      </div>
      {latest.top.slice(0, 3).map((item, index) => (
        <div
          key={item.make}
          style={{
            display: "flex",
            alignItems: "center",
            padding: "11px 0",
            borderTop: index === 0 ? "none" : `1px solid ${C.line}`,
          }}
        >
          <span
            style={{
              width: 38,
              color: C.muted,
              fontSize: 25,
              fontWeight: 700,
            }}
          >
            {index + 1}
          </span>
          <span
            style={{
              color: item.make === "TESLA" ? C.tesla : C.ink,
              fontSize: 28,
              fontWeight: 800,
            }}
          >
            {makeName(item.make)}
          </span>
          <span
            style={{
              marginLeft: "auto",
              color: C.ink,
              fontSize: 29,
              fontWeight: 700,
            }}
          >
            {formatNumber(item.rolling12)}
          </span>
        </div>
      ))}
    </Reveal>
  </Scene>
);

const RankingRow: React.FC<{
  item: MonthEntry["top"][number];
  index: number;
  maximum: number;
}> = ({item, index, maximum}) => {
  const frame = useCurrentFrame();
  const {fps} = useVideoConfig();
  const entrance = spring({
    frame: Math.max(0, frame - index * 5),
    fps,
    config: {damping: 19, stiffness: 115},
  });
  const progress = Math.min(1, entrance);

  return (
    <div
      style={{
        padding: "22px 0 24px",
        borderTop: index === 0 ? "none" : `1px solid ${C.line}`,
        opacity: 0.35 + progress * 0.65,
      }}
    >
      <div style={{display: "flex", alignItems: "center"}}>
        <div
          style={{
            width: 45,
            color: C.muted,
            fontSize: 25,
            fontWeight: 700,
          }}
        >
          {index + 1}
        </div>
        <div
          style={{
            color: item.make === "BYD" ? C.blue : C.ink,
            fontSize: 32,
            fontWeight: 800,
          }}
        >
          {makeName(item.make)}
        </div>
        <div
          style={{
            marginLeft: "auto",
            color: C.ink,
            fontSize: 34,
            fontWeight: 800,
            fontVariantNumeric: "tabular-nums",
          }}
        >
          {formatNumber(item.rolling12)}
        </div>
      </div>
      <div
        style={{
          height: 30,
          margin: "14px 0 0 45px",
          borderRadius: 9,
          background: C.track,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            height: "100%",
            width: `${(item.rolling12 / maximum) * progress * 100}%`,
            borderRadius: 9,
            background: makeColour(item.make),
          }}
        />
      </div>
    </div>
  );
};

const RankingScene: React.FC = () => {
  const topSix = latest.top.slice(0, 6);
  const maximum = topSix[0]!.rolling12;
  return (
    <Scene>
      <SectionTitle
        kicker={monthText(latest.month).toUpperCase()}
        title="The latest top six."
        subtitle="Rolling 12-month new car registrations by make"
      />
      <div style={{...card, marginTop: 34, padding: "24px 32px 16px"}}>
        {topSix.map((item, index) => (
          <RankingRow
            key={item.make}
            item={item}
            index={index}
            maximum={maximum}
          />
        ))}
      </div>
      <Reveal
        delay={36}
        style={{
          marginTop: 28,
          color: C.muted,
          fontSize: 27,
          lineHeight: 1.4,
          textAlign: "center",
        }}
      >
        Mercedes-Benz and BMW now sit behind Tesla.
      </Reveal>
    </Scene>
  );
};

const OutroScene: React.FC = () => (
  <Scene>
    <div
      style={{
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        textAlign: "center",
        paddingBottom: 90,
      }}
    >
      <Reveal>
        <Wordmark size={48} />
      </Reveal>
      <Reveal
        delay={8}
        style={{
          marginTop: 62,
          color: C.ink,
          fontSize: 86,
          lineHeight: 1.06,
          fontWeight: 800,
          letterSpacing: -4,
          whiteSpace: "pre-line",
        }}
      >
        {"BYD leads.\nTesla is third."}
      </Reveal>
      <Reveal
        delay={18}
        style={{
          marginTop: 34,
          color: C.muted,
          fontSize: 32,
          lineHeight: 1.4,
        }}
      >
        See where every make stands.
      </Reveal>
      <Reveal
        delay={28}
        style={{
          marginTop: 56,
          padding: "28px 38px",
          borderRadius: 22,
          background: C.blue,
          color: C.white,
          fontSize: 43,
          fontWeight: 800,
          letterSpacing: -1,
        }}
      >
        motormetrics.app
      </Reveal>
      <Reveal
        delay={36}
        style={{
          marginTop: 24,
          color: C.muted,
          fontSize: 23,
          fontWeight: 600,
        }}
      >
        Explore the full makes ranking
      </Reveal>
    </div>
  </Scene>
);

export const durationInFrames: number = 1260;

export const Video: React.FC = () => {
  const frame = useCurrentFrame();
  const {width, height} = useVideoConfig();

  return (
    <AbsoluteFill
      style={{
        background: C.paper,
        color: C.ink,
        fontFamily: FONT,
        fontVariantNumeric: "tabular-nums",
      }}
    >
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        style={{position: "absolute", inset: 0, pointerEvents: "none"}}
      >
        <circle
          cx={width + 80}
          cy="170"
          r="360"
          fill={C.lightBlue}
          opacity="0.08"
        />
        <circle
          cx="-170"
          cy={height - 250}
          r="390"
          fill={C.blue}
          opacity="0.035"
        />
      </svg>

      <div
        style={{
          position: "absolute",
          top: 46,
          left: 56,
          right: 56,
          zIndex: 20,
          opacity: interpolate(frame, [0, 10], [0, 1], CLAMP),
        }}
      >
        <BrandHeader />
      </div>

      <Sequence durationInFrames={132}>
        <IntroScene />
      </Sequence>
      <Sequence from={132} durationInFrames={282}>
        <OvertakeScene />
      </Sequence>
      <Sequence from={414} durationInFrames={222}>
        <LeadScene />
      </Sequence>
      <Sequence from={636} durationInFrames={240}>
        <TeslaScene />
      </Sequence>
      <Sequence from={876} durationInFrames={246}>
        <RankingScene />
      </Sequence>
      <Sequence from={1122} durationInFrames={138}>
        <OutroScene />
      </Sequence>

      <SourceFooter />
    </AbsoluteFill>
  );
};

export const Infographic: React.FC = () => {
  const bydLatest = getTotal(latest, "BYD");
  const toyotaLatest = getTotal(latest, "TOYOTA");

  return (
    <AbsoluteFill
      style={{
        background: C.paper,
        color: C.ink,
        fontFamily: FONT,
        fontVariantNumeric: "tabular-nums",
      }}
    >
      <div style={{position: "absolute", top: 42, left: 48, right: 48}}>
        <BrandHeader />
      </div>

      <div style={{position: "absolute", top: 132, left: 48, right: 48}}>
        <div
          style={{
            color: C.blue,
            fontSize: 19,
            fontWeight: 800,
            letterSpacing: 2.4,
          }}
        >
          SINGAPORE · NEW CAR REGISTRATIONS
        </div>
        <div
          style={{
            marginTop: 14,
            color: C.ink,
            fontSize: 64,
            lineHeight: 1.04,
            fontWeight: 800,
            letterSpacing: -2.8,
            whiteSpace: "pre-line",
          }}
        >
          {"BYD took the lead.\nThen pulled away."}
        </div>
        <div
          style={{
            marginTop: 18,
            color: C.muted,
            fontSize: 23,
            lineHeight: 1.35,
          }}
        >
          Rolling 12-month registrations by make · {monthText(first.month)} to{" "}
          {monthText(latest.month)}
        </div>
      </div>

      <div
        style={{
          ...card,
          position: "absolute",
          top: 350,
          left: 48,
          width: 984,
          height: 480,
          padding: "22px 26px",
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 4px",
          }}
        >
          <div style={{display: "flex", gap: 25}}>
            {[
              {name: "BYD", colour: C.blue},
              {name: "Toyota", colour: C.lightBlue},
            ].map((item) => (
              <div
                key={item.name}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 21,
                  fontWeight: 700,
                }}
              >
                <span
                  style={{
                    width: 13,
                    height: 13,
                    borderRadius: 99,
                    background: item.colour,
                  }}
                />
                {item.name}
              </div>
            ))}
          </div>
          <div style={{fontSize: 18, color: C.muted, fontWeight: 600}}>
            Rolling totals at the overtake below
          </div>
        </div>

        <div style={{height: 292, marginTop: 2}}>
          <DuoChart />
        </div>

        <div
          style={{
            borderTop: `1px solid ${C.line}`,
            marginTop: 4,
            paddingTop: 16,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div>
            <div
              style={{
                color: C.blue,
                fontSize: 18,
                fontWeight: 800,
                letterSpacing: 1.2,
              }}
            >
              {monthText(bydOvertake.month).toUpperCase()} · BYD TOOK NO.{" "}
              {bydOvertake.newRank}
            </div>
            <div style={{marginTop: 5, color: C.muted, fontSize: 18}}>
              BYD passed Toyota
            </div>
          </div>
          <div style={{fontSize: 25, fontWeight: 700, whiteSpace: "nowrap"}}>
            BYD <span style={{color: C.blue}}>{formatNumber(bydOvertake.total)}</span>
            <span style={{color: C.muted, fontWeight: 500}}> · Toyota </span>
            {formatNumber(bydOvertake.otherTotal)}
          </div>
        </div>
      </div>

      <div
        style={{
          ...card,
          position: "absolute",
          top: 856,
          left: 48,
          width: 480,
          height: 316,
          padding: 25,
          boxSizing: "border-box",
        }}
      >
        <div
          style={{
            color: C.muted,
            fontSize: 18,
            fontWeight: 800,
            letterSpacing: 1.5,
          }}
        >
          LATEST · {monthText(latest.month).toUpperCase()}
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            marginTop: 16,
          }}
        >
          <span style={{fontSize: 30, fontWeight: 800, color: C.blue}}>BYD</span>
          <span style={{fontSize: 45, fontWeight: 800, color: C.blue}}>
            {formatNumber(bydLatest)}
          </span>
        </div>
        <div
          style={{
            height: 25,
            marginTop: 12,
            borderRadius: 8,
            background: C.blue,
          }}
        />
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-end",
            marginTop: 22,
          }}
        >
          <span style={{fontSize: 26, fontWeight: 700}}>Toyota</span>
          <span style={{fontSize: 34, fontWeight: 800}}>
            {formatNumber(toyotaLatest)}
          </span>
        </div>
        <div
          style={{
            height: 25,
            marginTop: 12,
            borderRadius: 8,
            background: C.track,
            overflow: "hidden",
          }}
        >
          <div
            style={{
              height: "100%",
              width: `${(toyotaLatest / bydLatest) * 100}%`,
              borderRadius: 8,
              background: C.lightBlue,
            }}
          />
        </div>
        <div
          style={{
            marginTop: 19,
            color: C.muted,
            fontSize: 21,
            lineHeight: 1.3,
          }}
        >
          BYD’s rolling total is more than double Toyota’s.
        </div>
      </div>

      <div
        style={{
          ...card,
          position: "absolute",
          top: 856,
          right: 48,
          width: 480,
          height: 316,
          padding: 25,
          boxSizing: "border-box",
          borderTop: `6px solid ${C.tesla}`,
        }}
      >
        <div
          style={{
            color: C.tesla,
            fontSize: 18,
            fontWeight: 800,
            letterSpacing: 1.5,
          }}
        >
          TESLA’S CLIMB
        </div>
        <div
          style={{
            marginTop: 10,
            color: C.ink,
            fontSize: 39,
            fontWeight: 800,
            letterSpacing: -1.2,
          }}
        >
          No. {getRank(first, "TESLA")} → No. {getRank(latest, "TESLA")}
        </div>
        <div
          style={{
            marginTop: 9,
            color: C.tesla,
            fontSize: 34,
            fontWeight: 800,
          }}
        >
          {formatNumber(getTotal(first, "TESLA"))} →{" "}
          {formatNumber(getTotal(latest, "TESLA"))}
        </div>
        <div style={{marginTop: 4, color: C.muted, fontSize: 18}}>
          {monthText(first.month)} → {monthText(latest.month)}
        </div>
        <div
          style={{
            borderTop: `1px solid ${C.line}`,
            marginTop: 16,
            paddingTop: 14,
            color: C.ink,
            fontSize: 20,
            fontWeight: 700,
          }}
        >
          {monthText(teslaOvertake.month)} · passed BMW
        </div>
        <div style={{marginTop: 5, color: C.muted, fontSize: 21}}>
          Tesla{" "}
          <strong style={{color: C.tesla}}>
            {formatNumber(teslaOvertake.total)}
          </strong>{" "}
          vs BMW{" "}
          <strong style={{color: C.ink}}>
            {formatNumber(teslaOvertake.otherTotal)}
          </strong>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          top: 1195,
          left: 48,
          right: 48,
          color: C.muted,
          fontSize: 20,
        }}
      >
        Rolling 12-month new car registrations by make.
      </div>
      <div
        style={{
          position: "absolute",
          top: 1232,
          left: 48,
          right: 48,
          color: C.blue,
          fontSize: 27,
          fontWeight: 800,
        }}
      >
        Full makes ranking: motormetrics.app
      </div>

      <div
        style={{
          position: "absolute",
          left: 48,
          right: 48,
          bottom: 28,
          borderTop: `1px solid ${C.line}`,
          paddingTop: 16,
          display: "flex",
          justifyContent: "space-between",
          color: C.muted,
          fontSize: 19,
        }}
      >
        <span style={{color: C.ink, fontWeight: 700}}>Source: LTA</span>
        <span>Data to {monthText(latest.month)}</span>
      </div>
    </AbsoluteFill>
  );
};
