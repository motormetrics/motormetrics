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
import { loadFont } from "@remotion/fonts";
import data from "./data.json";

const FONT_FAMILY = "Geist";

void loadFont({
  family: FONT_FAMILY,
  url: staticFile("Geist-Medium.ttf"),
  weight: "500",
});
void loadFont({
  family: FONT_FAMILY,
  url: staticFile("Geist-SemiBold.ttf"),
  weight: "600",
});
void loadFont({
  family: FONT_FAMILY,
  url: staticFile("Geist-Bold.ttf"),
  weight: "700",
});
void loadFont({
  family: FONT_FAMILY,
  url: staticFile("Geist-ExtraBold.ttf"),
  weight: "800",
});

export const durationInFrames = 480;

const COLORS = {
  ink: "#062F5C",
  deepBlue: "#0961BB",
  lightBlue: "#8DBBF0",
  muted: "#486985",
  bg: "#F5F8FC",
  card: "#FFFFFF",
  border: "#D8E4F2",
  subtleBg: "#EBF2FA",
  softSlate: "#E2EAF4",
  tealAccent: "#0D8A9E",
  amberAccent: "#D97706",
};

type TopEntry = {
  make: string;
  rolling12: number;
};

type MonthEntry = {
  month: string;
  top: TopEntry[];
};

type OvertakeEntry = {
  month: string;
  make: string;
  passed: string;
  newRank: number;
  total: number;
  otherTotal: number;
};

const monthsData: MonthEntry[] = data.months;
const overtakesData: OvertakeEntry[] = data.overtakes;

const firstMonthEntry = monthsData[0];
const latestMonthEntry = monthsData[monthsData.length - 1];

const MONTH_NAMES = [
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

function formatNumber(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function formatMake(make: string): string {
  if (make === "MERCEDES BENZ") return "Mercedes-Benz";
  if (make === "BYD" || make === "BMW" || make === "MG" || make === "GAC") {
    return make;
  }
  return make.charAt(0).toUpperCase() + make.slice(1).toLowerCase();
}

function formatMonth(ym: string): string {
  const [year, monthStr] = ym.split("-");
  const monthIdx = parseInt(monthStr, 10) - 1;
  return `${MONTH_NAMES[monthIdx] ?? monthStr} ${year}`;
}

function getMakeStat(monthEntry: MonthEntry, make: string): { rank: number; rolling12: number } | null {
  const idx = monthEntry.top.findIndex((t) => t.make === make);
  if (idx === -1) return null;
  return { rank: idx + 1, rolling12: monthEntry.top[idx].rolling12 };
}

function getSeries(make: string): (number | null)[] {
  return monthsData.map((m) => {
    const found = m.top.find((t) => t.make === make);
    return found ? found.rolling12 : null;
  });
}

const bydOvertake =
  overtakesData.find((o) => o.make === "BYD" && o.passed === "TOYOTA") ?? {
    month: "2025-06",
    make: "BYD",
    passed: "TOYOTA",
    newRank: 1,
    total: 8271,
    otherTotal: 8172,
  };

const teslaPassedHyundai =
  overtakesData.find((o) => o.make === "TESLA" && o.passed === "HYUNDAI") ?? {
    month: "2024-11",
    make: "TESLA",
    passed: "HYUNDAI",
    newRank: 6,
    total: 2306,
    otherTotal: 2136,
  };

const teslaPassedHonda =
  overtakesData.find((o) => o.make === "TESLA" && o.passed === "HONDA") ?? {
    month: "2026-03",
    make: "TESLA",
    passed: "HONDA",
    newRank: 4,
    total: 4578,
    otherTotal: 4463,
  };

const teslaPassedMerc =
  overtakesData.find((o) => o.make === "TESLA" && o.passed === "MERCEDES BENZ") ?? {
    month: "2026-03",
    make: "TESLA",
    passed: "MERCEDES BENZ",
    newRank: 4,
    total: 4578,
    otherTotal: 4353,
  };

const teslaPassedBmw =
  overtakesData.find((o) => o.make === "TESLA" && o.passed === "BMW") ?? {
    month: "2026-04",
    make: "TESLA",
    passed: "BMW",
    newRank: 3,
    total: 4624,
    otherTotal: 4517,
  };

const gacPassedHyundai =
  overtakesData.find((o) => o.make === "GAC" && o.passed === "HYUNDAI") ?? {
    month: "2026-03",
    make: "GAC",
    passed: "HYUNDAI",
    newRank: 7,
    total: 1335,
    otherTotal: 1267,
  };

const cheryPassedGac =
  overtakesData.find((o) => o.make === "CHERY" && o.passed === "GAC") ?? {
    month: "2026-05",
    make: "CHERY",
    passed: "GAC",
    newRank: 7,
    total: 1609,
    otherTotal: 1515,
  };

const xpengPassedZeekr =
  overtakesData.find((o) => o.make === "XPENG" && o.passed === "ZEEKR") ?? {
    month: "2026-09",
    make: "XPENG",
    passed: "ZEEKR",
    newRank: 10,
    total: 1557,
    otherTotal: 1486,
  };

const BrandHeader: React.FC<{ sceneIndex?: number; compact?: boolean }> = ({
  sceneIndex,
  compact = false,
}) => {
  return (
    <div style={{ width: "100%" }}>
      {typeof sceneIndex === "number" && (
        <div
          style={{
            display: "flex",
            gap: 10,
            marginBottom: 20,
          }}
        >
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              style={{
                flex: 1,
                height: 6,
                borderRadius: 3,
                backgroundColor:
                  idx <= sceneIndex ? COLORS.deepBlue : COLORS.border,
              }}
            />
          ))}
        </div>
      )}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div
            style={{
              display: "flex",
              alignItems: "flex-end",
              gap: 4,
              height: compact ? 26 : 32,
              padding: "4px 6px",
              borderRadius: 8,
              backgroundColor: COLORS.ink,
            }}
          >
            <div
              style={{
                width: 5,
                height: compact ? 10 : 12,
                borderRadius: 2,
                backgroundColor: COLORS.lightBlue,
              }}
            />
            <div
              style={{
                width: 5,
                height: compact ? 14 : 18,
                borderRadius: 2,
                backgroundColor: "#FFFFFF",
              }}
            />
            <div
              style={{
                width: 5,
                height: compact ? 18 : 24,
                borderRadius: 2,
                backgroundColor: COLORS.deepBlue,
              }}
            />
          </div>
          <span
            style={{
              fontFamily: FONT_FAMILY,
              fontWeight: 800,
              fontSize: compact ? 24 : 30,
              letterSpacing: "-0.02em",
              color: COLORS.ink,
            }}
          >
            MotorMetrics
          </span>
        </div>
        <div
          style={{
            padding: compact ? "6px 14px" : "8px 18px",
            borderRadius: 999,
            backgroundColor: COLORS.subtleBg,
            border: `1.5px solid ${COLORS.border}`,
            fontFamily: FONT_FAMILY,
            fontWeight: 600,
            fontSize: compact ? 17 : 21,
            color: COLORS.deepBlue,
          }}
        >
          motormetrics.app
        </div>
      </div>
    </div>
  );
};

const BrandFooter: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  return (
    <div
      style={{
        width: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        paddingTop: compact ? 12 : 18,
        borderTop: `1.5px solid ${COLORS.border}`,
      }}
    >
      <div
        style={{
          fontFamily: FONT_FAMILY,
          fontWeight: 600,
          fontSize: compact ? 16 : 22,
          color: COLORS.muted,
        }}
      >
        Source: LTA · Rolling 12-month new car registrations, Singapore
      </div>
      <div
        style={{
          fontFamily: FONT_FAMILY,
          fontWeight: 700,
          fontSize: compact ? 16 : 22,
          color: COLORS.ink,
        }}
      >
        MotorMetrics · motormetrics.app
      </div>
    </div>
  );
};

const Scene1Overtake: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerEnter = spring({ frame, fps, config: { damping: 200 } });
  const cardsEnter = spring({
    frame: Math.max(0, frame - 6),
    fps,
    config: { damping: 200 },
  });
  const lineProgress = interpolate(frame, [8, 48], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const badgeEnter = spring({
    frame: Math.max(0, frame - 26),
    fps,
    config: { damping: 16, stiffness: 180 },
  });

  const bydStart = getMakeStat(firstMonthEntry, "BYD")!;
  const bydEnd = getMakeStat(latestMonthEntry, "BYD")!;
  const toyotaStart = getMakeStat(firstMonthEntry, "TOYOTA")!;
  const toyotaEnd = getMakeStat(latestMonthEntry, "TOYOTA")!;

  const bydSeries = getSeries("BYD").map((v) => v ?? 0);
  const toyotaSeries = getSeries("TOYOTA").map((v) => v ?? 0);

  const chartW = 916;
  const chartH = 470;
  const padL = 28;
  const padR = 28;
  const padT = 56;
  const padB = 56;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const minVal = 4500;
  const maxVal = 14500;

  const getX = (i: number) =>
    padL + (i / (monthsData.length - 1)) * plotW;
  const getY = (val: number) =>
    padT + plotH - ((val - minVal) / (maxVal - minVal)) * plotH;

  const visibleCount = Math.max(
    2,
    Math.round(lineProgress * monthsData.length)
  );

  const buildPath = (series: number[], count: number) =>
    series
      .slice(0, count)
      .map((v, i) => `${i === 0 ? "M" : "L"} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`)
      .join(" ");

  const bydAreaPath = `${buildPath(bydSeries, visibleCount)} L ${getX(
    visibleCount - 1
  ).toFixed(1)} ${(padT + plotH).toFixed(1)} L ${getX(0).toFixed(1)} ${(
    padT + plotH
  ).toFixed(1)} Z`;

  const overtakeIndex = monthsData.findIndex(
    (m) => m.month === bydOvertake.month
  );
  const overtakeX = getX(overtakeIndex);
  const overtakeY = getY(bydOvertake.total);

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        justifyContent: "space-between",
      }}
    >
      <div
        style={{
          opacity: headerEnter,
          transform: `translateY(${(1 - headerEnter) * 18}px)`,
        }}
      >
        <div
          style={{
            display: "inline-block",
            padding: "8px 16px",
            borderRadius: 8,
            backgroundColor: COLORS.subtleBg,
            color: COLORS.deepBlue,
            fontFamily: FONT_FAMILY,
            fontWeight: 700,
            fontSize: 20,
            letterSpacing: "0.05em",
            textTransform: "uppercase",
            marginBottom: 16,
          }}
        >
          Lead Change · {formatMonth(firstMonthEntry.month)} –{" "}
          {formatMonth(latestMonthEntry.month)}
        </div>
        <div
          style={{
            fontFamily: FONT_FAMILY,
            fontWeight: 800,
            fontSize: 54,
            lineHeight: 1.1,
            letterSpacing: "-0.025em",
            color: COLORS.ink,
            marginBottom: 12,
          }}
        >
          BYD overtakes Toyota and pulls away at #1
        </div>
        <div
          style={{
            fontFamily: FONT_FAMILY,
            fontWeight: 500,
            fontSize: 26,
            color: COLORS.muted,
          }}
        >
          Rolling 12-month new car registrations by make
        </div>
      </div>

      <div
        style={{
          display: "flex",
          gap: 24,
          opacity: cardsEnter,
          transform: `translateY(${(1 - cardsEnter) * 20}px)`,
        }}
      >
        <div
          style={{
            flex: 1,
            backgroundColor: COLORS.deepBlue,
            borderRadius: 24,
            padding: "28px 32px",
            color: "#FFFFFF",
            boxShadow: "0 12px 28px rgba(9, 97, 187, 0.18)",
          }}
        >
          <div
            style={{
              fontFamily: FONT_FAMILY,
              fontWeight: 700,
              fontSize: 20,
              letterSpacing: "0.04em",
              color: COLORS.lightBlue,
              textTransform: "uppercase",
              marginBottom: 8,
            }}
          >
            #{bydEnd.rank} in {formatMonth(latestMonthEntry.month)} · BYD
          </div>
          <div
            style={{
              fontFamily: FONT_FAMILY,
              fontWeight: 800,
              fontSize: 72,
              lineHeight: 1.05,
              letterSpacing: "-0.03em",
              marginBottom: 12,
            }}
          >
            {formatNumber(bydEnd.rolling12)}
          </div>
          <div
            style={{
              fontFamily: FONT_FAMILY,
              fontWeight: 600,
              fontSize: 22,
              color: "#E2EEFC",
            }}
          >
            {formatMonth(firstMonthEntry.month)}: #{bydStart.rank} with{" "}
            {formatNumber(bydStart.rolling12)}
          </div>
        </div>

        <div
          style={{
            flex: 1,
            backgroundColor: COLORS.card,
            borderRadius: 24,
            padding: "28px 32px",
            border: `2px solid ${COLORS.border}`,
          }}
        >
          <div
            style={{
              fontFamily: FONT_FAMILY,
              fontWeight: 700,
              fontSize: 20,
              letterSpacing: "0.04em",
              color: COLORS.muted,
              textTransform: "uppercase",
              marginBottom: 8,
            }}
          >
            #{toyotaEnd.rank} in {formatMonth(latestMonthEntry.month)} · Toyota
          </div>
          <div
            style={{
              fontFamily: FONT_FAMILY,
              fontWeight: 800,
              fontSize: 72,
              lineHeight: 1.05,
              letterSpacing: "-0.03em",
              color: COLORS.ink,
              marginBottom: 12,
            }}
          >
            {formatNumber(toyotaEnd.rolling12)}
          </div>
          <div
            style={{
              fontFamily: FONT_FAMILY,
              fontWeight: 600,
              fontSize: 22,
              color: COLORS.muted,
            }}
          >
            {formatMonth(firstMonthEntry.month)}: #{toyotaStart.rank} with{" "}
            {formatNumber(toyotaStart.rolling12)}
          </div>
        </div>
      </div>

      <div
        style={{
          backgroundColor: COLORS.card,
          borderRadius: 28,
          border: `2px solid ${COLORS.border}`,
          padding: "30px 32px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 14,
          }}
        >
          <div
            style={{
              fontFamily: FONT_FAMILY,
              fontWeight: 700,
              fontSize: 22,
              color: COLORS.ink,
              textTransform: "uppercase",
              letterSpacing: "0.04em",
            }}
          >
            24-Month Trajectory
          </div>
          <div style={{ display: "flex", gap: 24 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 9,
                  backgroundColor: COLORS.deepBlue,
                }}
              />
              <span
                style={{
                  fontFamily: FONT_FAMILY,
                  fontWeight: 700,
                  fontSize: 22,
                  color: COLORS.ink,
                }}
              >
                BYD
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 9,
                  backgroundColor: COLORS.muted,
                }}
              />
              <span
                style={{
                  fontFamily: FONT_FAMILY,
                  fontWeight: 700,
                  fontSize: 22,
                  color: COLORS.muted,
                }}
              >
                Toyota
              </span>
            </div>
          </div>
        </div>

        <svg width={chartW} height={chartH} style={{ overflow: "visible" }}>
          <defs>
            <linearGradient id="bydGradVideo" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={COLORS.deepBlue} stopOpacity={0.22} />
              <stop offset="100%" stopColor={COLORS.deepBlue} stopOpacity={0.0} />
            </linearGradient>
          </defs>

          {[0, 7, 14, 23].map((idx) => (
            <g key={idx}>
              <line
                x1={getX(idx)}
                y1={padT}
                x2={getX(idx)}
                y2={padT + plotH}
                stroke={COLORS.border}
                strokeDasharray="6 6"
                strokeWidth={1.5}
              />
              <text
                x={getX(idx)}
                y={chartH - 12}
                textAnchor={
                  idx === 0 ? "start" : idx === 23 ? "end" : "middle"
                }
                fontFamily={FONT_FAMILY}
                fontWeight={600}
                fontSize={20}
                fill={COLORS.muted}
              >
                {formatMonth(monthsData[idx].month)}
              </text>
            </g>
          ))}

          <path d={bydAreaPath} fill="url(#bydGradVideo)" />

          <path
            d={buildPath(toyotaSeries, visibleCount)}
            fill="none"
            stroke={COLORS.muted}
            strokeWidth={6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          <path
            d={buildPath(bydSeries, visibleCount)}
            fill="none"
            stroke={COLORS.deepBlue}
            strokeWidth={8}
            strokeLinecap="round"
            strokeLinejoin="round"
          />

          <circle
            cx={getX(0)}
            cy={getY(toyotaStart.rolling12)}
            r={7}
            fill={COLORS.muted}
          />
          <text
            x={getX(0) + 12}
            y={getY(toyotaStart.rolling12) - 14}
            fontFamily={FONT_FAMILY}
            fontWeight={700}
            fontSize={22}
            fill={COLORS.muted}
          >
            Toyota {formatNumber(toyotaStart.rolling12)}
          </text>

          <circle
            cx={getX(0)}
            cy={getY(bydStart.rolling12)}
            r={7}
            fill={COLORS.deepBlue}
          />
          <text
            x={getX(0) + 12}
            y={getY(bydStart.rolling12) + 28}
            fontFamily={FONT_FAMILY}
            fontWeight={700}
            fontSize={22}
            fill={COLORS.deepBlue}
          >
            BYD {formatNumber(bydStart.rolling12)}
          </text>

          {visibleCount >= monthsData.length && (
            <>
              <circle
                cx={getX(23)}
                cy={getY(bydEnd.rolling12)}
                r={10}
                fill={COLORS.deepBlue}
                stroke="#FFFFFF"
                strokeWidth={3}
              />
              <text
                x={getX(23) - 16}
                y={getY(bydEnd.rolling12) + 8}
                textAnchor="end"
                fontFamily={FONT_FAMILY}
                fontWeight={800}
                fontSize={26}
                fill={COLORS.deepBlue}
              >
                {formatNumber(bydEnd.rolling12)}
              </text>

              <circle
                cx={getX(23)}
                cy={getY(toyotaEnd.rolling12)}
                r={9}
                fill={COLORS.muted}
                stroke="#FFFFFF"
                strokeWidth={3}
              />
              <text
                x={getX(23) - 16}
                y={getY(toyotaEnd.rolling12) - 14}
                textAnchor="end"
                fontFamily={FONT_FAMILY}
                fontWeight={800}
                fontSize={24}
                fill={COLORS.ink}
              >
                {formatNumber(toyotaEnd.rolling12)}
              </text>
            </>
          )}

          <g
            style={{
              opacity: badgeEnter,
              transform: `scale(${0.85 + 0.15 * badgeEnter})`,
              transformOrigin: `${overtakeX}px ${overtakeY}px`,
            }}
          >
            <circle
              cx={overtakeX}
              cy={overtakeY}
              r={11}
              fill={COLORS.ink}
              stroke="#FFFFFF"
              strokeWidth={4}
            />
            <rect
              x={overtakeX - 160}
              y={overtakeY - 108}
              width={360}
              height={82}
              rx={14}
              fill={COLORS.ink}
            />
            <text
              x={overtakeX + 20}
              y={overtakeY - 72}
              textAnchor="middle"
              fontFamily={FONT_FAMILY}
              fontWeight={700}
              fontSize={18}
              fill={COLORS.lightBlue}
            >
              {formatMonth(bydOvertake.month).toUpperCase()} · OVERTAKE FOR #
              {bydOvertake.newRank}
            </text>
            <text
              x={overtakeX + 20}
              y={overtakeY - 42}
              textAnchor="middle"
              fontFamily={FONT_FAMILY}
              fontWeight={800}
              fontSize={22}
              fill="#FFFFFF"
            >
              BYD {formatNumber(bydOvertake.total)} vs Toyota{" "}
              {formatNumber(bydOvertake.otherTotal)}
            </text>
          </g>
        </svg>
      </div>
    </div>
  );
};

const Scene2PodiumChase: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerEnter = spring({ frame, fps, config: { damping: 200 } });

  const podiumMakes = ["TESLA", "MERCEDES BENZ", "BMW", "HONDA"];
  const maxBar = 5500;

  const teslaOvertakeCards = [
    {
      month: teslaPassedHyundai.month,
      rank: teslaPassedHyundai.newRank,
      title: `Passed ${formatMake(teslaPassedHyundai.passed)}`,
      figures: `${formatNumber(teslaPassedHyundai.total)} vs ${formatNumber(
        teslaPassedHyundai.otherTotal
      )}`,
    },
    {
      month: teslaPassedHonda.month,
      rank: teslaPassedHonda.newRank,
      title: `Passed ${formatMake(teslaPassedHonda.passed)} & ${formatMake(
        teslaPassedMerc.passed
      )}`,
      figures: `${formatNumber(teslaPassedHonda.total)} vs ${formatNumber(
        teslaPassedHonda.otherTotal
      )} & ${formatNumber(teslaPassedMerc.otherTotal)}`,
    },
    {
      month: teslaPassedBmw.month,
      rank: teslaPassedBmw.newRank,
      title: `Passed ${formatMake(teslaPassedBmw.passed)}`,
      figures: `${formatNumber(teslaPassedBmw.total)} vs ${formatNumber(
        teslaPassedBmw.otherTotal
      )}`,
    },
  ];

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        justifyContent: "space-between",
      }}
    >
      <div
        style={{
          opacity: headerEnter,
          transform: `translateY(${(1 - headerEnter) * 18}px)`,
        }}
      >
        <div
          style={{
            display: "inline-block",
            padding: "8px 16px",
            borderRadius: 8,
            backgroundColor: COLORS.subtleBg,
            color: COLORS.deepBlue,
            fontFamily: FONT_FAMILY,
            fontWeight: 700,
            fontSize: 20,
            letterSpacing: "0.05em",
            textTransform: "uppercase",
            marginBottom: 16,
          }}
        >
          Ranks #3 to #6 · The Podium Shake-Up
        </div>
        <div
          style={{
            fontFamily: FONT_FAMILY,
            fontWeight: 800,
            fontSize: 54,
            lineHeight: 1.1,
            letterSpacing: "-0.025em",
            color: COLORS.ink,
            marginBottom: 12,
          }}
        >
          Tesla climbs from #{teslaPassedHyundai.newRank} to #
          {teslaPassedBmw.newRank}
        </div>
        <div
          style={{
            fontFamily: FONT_FAMILY,
            fontWeight: 500,
            fontSize: 26,
            color: COLORS.muted,
          }}
        >
          Passing Honda, Mercedes-Benz and BMW in {teslaPassedBmw.month.slice(0, 4)}
        </div>
      </div>

      <div style={{ display: "flex", gap: 18 }}>
        {teslaOvertakeCards.map((item, idx) => {
          const cardAnim = spring({
            frame: Math.max(0, frame - 6 - idx * 5),
            fps,
            config: { damping: 180 },
          });
          const isHighlight = idx === 2;
          return (
            <div
              key={idx}
              style={{
                flex: 1,
                backgroundColor: isHighlight ? COLORS.ink : COLORS.card,
                border: `2px solid ${
                  isHighlight ? COLORS.ink : COLORS.border
                }`,
                borderRadius: 22,
                padding: "22px 24px",
                opacity: cardAnim,
                transform: `translateY(${(1 - cardAnim) * 20}px)`,
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 10,
                }}
              >
                <span
                  style={{
                    fontFamily: FONT_FAMILY,
                    fontWeight: 700,
                    fontSize: 19,
                    color: isHighlight ? COLORS.lightBlue : COLORS.deepBlue,
                    textTransform: "uppercase",
                  }}
                >
                  {formatMonth(item.month)}
                </span>
                <span
                  style={{
                    padding: "4px 10px",
                    borderRadius: 8,
                    backgroundColor: isHighlight
                      ? COLORS.deepBlue
                      : COLORS.subtleBg,
                    fontFamily: FONT_FAMILY,
                    fontWeight: 800,
                    fontSize: 18,
                    color: isHighlight ? "#FFFFFF" : COLORS.ink,
                  }}
                >
                  Rank #{item.rank}
                </span>
              </div>
              <div
                style={{
                  fontFamily: FONT_FAMILY,
                  fontWeight: 800,
                  fontSize: 24,
                  color: isHighlight ? "#FFFFFF" : COLORS.ink,
                  marginBottom: 8,
                  lineHeight: 1.2,
                }}
              >
                {item.title}
              </div>
              <div
                style={{
                  fontFamily: FONT_FAMILY,
                  fontWeight: 600,
                  fontSize: 20,
                  color: isHighlight ? "#D0E4FA" : COLORS.muted,
                }}
              >
                {item.figures}
              </div>
            </div>
          );
        })}
      </div>

      <div
        style={{
          backgroundColor: COLORS.card,
          borderRadius: 28,
          border: `2px solid ${COLORS.border}`,
          padding: "32px 36px",
          display: "flex",
          flexDirection: "column",
          gap: 28,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span
            style={{
              fontFamily: FONT_FAMILY,
              fontWeight: 700,
              fontSize: 22,
              color: COLORS.ink,
              textTransform: "uppercase",
              letterSpacing: "0.04em",
            }}
          >
            Ranks #3–#6: {formatMonth(latestMonthEntry.month)} vs{" "}
            {formatMonth(firstMonthEntry.month)}
          </span>
          <div style={{ display: "flex", gap: 20 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: 4,
                  backgroundColor: COLORS.deepBlue,
                }}
              />
              <span
                style={{
                  fontFamily: FONT_FAMILY,
                  fontWeight: 700,
                  fontSize: 19,
                  color: COLORS.ink,
                }}
              >
                {formatMonth(latestMonthEntry.month)}
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div
                style={{
                  width: 16,
                  height: 16,
                  borderRadius: 4,
                  backgroundColor: COLORS.lightBlue,
                }}
              />
              <span
                style={{
                  fontFamily: FONT_FAMILY,
                  fontWeight: 600,
                  fontSize: 19,
                  color: COLORS.muted,
                }}
              >
                {formatMonth(firstMonthEntry.month)}
              </span>
            </div>
          </div>
        </div>

        {podiumMakes.map((make, idx) => {
          const startStat = getMakeStat(firstMonthEntry, make)!;
          const endStat = getMakeStat(latestMonthEntry, make)!;
          const barGrow = spring({
            frame: Math.max(0, frame - 14 - idx * 5),
            fps,
            config: { damping: 200 },
          });
          const isTesla = make === "TESLA";

          return (
            <div
              key={make}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 10,
                paddingBottom: idx < podiumMakes.length - 1 ? 20 : 0,
                borderBottom:
                  idx < podiumMakes.length - 1
                    ? `1.5px solid ${COLORS.subtleBg}`
                    : "none",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
                  <div
                    style={{
                      width: 48,
                      height: 40,
                      borderRadius: 10,
                      backgroundColor: isTesla
                        ? COLORS.deepBlue
                        : COLORS.subtleBg,
                      color: isTesla ? "#FFFFFF" : COLORS.ink,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontFamily: FONT_FAMILY,
                      fontWeight: 800,
                      fontSize: 22,
                    }}
                  >
                    #{endStat.rank}
                  </div>
                  <span
                    style={{
                      fontFamily: FONT_FAMILY,
                      fontWeight: 800,
                      fontSize: 28,
                      color: COLORS.ink,
                    }}
                  >
                    {formatMake(make)}
                  </span>
                </div>
                <span
                  style={{
                    fontFamily: FONT_FAMILY,
                    fontWeight: 600,
                    fontSize: 21,
                    color: COLORS.muted,
                  }}
                >
                  {formatMonth(firstMonthEntry.month)}: #{startStat.rank} (
                  {formatNumber(startStat.rolling12)})
                </span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <div
                  style={{
                    height: 34,
                    width: `${
                      (endStat.rolling12 / maxBar) * 700 * barGrow
                    }px`,
                    backgroundColor: isTesla ? COLORS.deepBlue : COLORS.ink,
                    borderRadius: 8,
                  }}
                />
                <span
                  style={{
                    fontFamily: FONT_FAMILY,
                    fontWeight: 800,
                    fontSize: 26,
                    color: isTesla ? COLORS.deepBlue : COLORS.ink,
                  }}
                >
                  {formatNumber(endStat.rolling12)}
                </span>
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
                <div
                  style={{
                    height: 18,
                    width: `${
                      (startStat.rolling12 / maxBar) * 700 * barGrow
                    }px`,
                    backgroundColor: COLORS.lightBlue,
                    borderRadius: 6,
                    opacity: 0.75,
                  }}
                />
                <span
                  style={{
                    fontFamily: FONT_FAMILY,
                    fontWeight: 600,
                    fontSize: 20,
                    color: COLORS.muted,
                  }}
                >
                  {formatNumber(startStat.rolling12)}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const Scene3NewWave: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerEnter = spring({ frame, fps, config: { damping: 200 } });

  const novLower = firstMonthEntry.top.slice(6, 12);
  const octLower = latestMonthEntry.top.slice(6, 12);

  const lowerOvertakes = [gacPassedHyundai, cheryPassedGac, xpengPassedZeekr];

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        justifyContent: "space-between",
      }}
    >
      <div
        style={{
          opacity: headerEnter,
          transform: `translateY(${(1 - headerEnter) * 18}px)`,
        }}
      >
        <div
          style={{
            display: "inline-block",
            padding: "8px 16px",
            borderRadius: 8,
            backgroundColor: COLORS.subtleBg,
            color: COLORS.deepBlue,
            fontFamily: FONT_FAMILY,
            fontWeight: 700,
            fontSize: 20,
            letterSpacing: "0.05em",
            textTransform: "uppercase",
            marginBottom: 16,
          }}
        >
          Ranks #7 to #12 · Lower-Half Turnover
        </div>
        <div
          style={{
            fontFamily: FONT_FAMILY,
            fontWeight: 800,
            fontSize: 54,
            lineHeight: 1.1,
            letterSpacing: "-0.025em",
            color: COLORS.ink,
            marginBottom: 12,
          }}
        >
          Five new entrants take #7 to #11
        </div>
        <div
          style={{
            fontFamily: FONT_FAMILY,
            fontWeight: 500,
            fontSize: 26,
            color: COLORS.muted,
          }}
        >
          Chery, GAC, MG, Xpeng and Zeekr enter Singapore&apos;s Top 12
        </div>
      </div>

      <div style={{ display: "flex", gap: 24 }}>
        <div
          style={{
            flex: 1,
            backgroundColor: COLORS.card,
            borderRadius: 26,
            border: `2px solid ${COLORS.border}`,
            padding: "28px 28px",
          }}
        >
          <div
            style={{
              padding: "10px 16px",
              borderRadius: 12,
              backgroundColor: COLORS.subtleBg,
              fontFamily: FONT_FAMILY,
              fontWeight: 700,
              fontSize: 21,
              color: COLORS.muted,
              textTransform: "uppercase",
              letterSpacing: "0.04em",
              marginBottom: 22,
            }}
          >
            {formatMonth(firstMonthEntry.month)} · Ranks #7–#12
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {novLower.map((entry, idx) => {
              const rank = idx + 7;
              const stillInTop12 = getMakeStat(latestMonthEntry, entry.make);
              const rowEnter = spring({
                frame: Math.max(0, frame - 6 - idx * 3),
                fps,
                config: { damping: 200 },
              });
              return (
                <div
                  key={entry.make}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "14px 16px",
                    borderRadius: 14,
                    backgroundColor: COLORS.bg,
                    opacity: rowEnter,
                  }}
                >
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 14 }}
                  >
                    <span
                      style={{
                        fontFamily: FONT_FAMILY,
                        fontWeight: 800,
                        fontSize: 22,
                        color: COLORS.muted,
                        width: 44,
                      }}
                    >
                      #{rank}
                    </span>
                    <span
                      style={{
                        fontFamily: FONT_FAMILY,
                        fontWeight: 700,
                        fontSize: 25,
                        color: COLORS.ink,
                      }}
                    >
                      {formatMake(entry.make)}
                    </span>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div
                      style={{
                        fontFamily: FONT_FAMILY,
                        fontWeight: 800,
                        fontSize: 24,
                        color: COLORS.muted,
                      }}
                    >
                      {formatNumber(entry.rolling12)}
                    </div>
                    <div
                      style={{
                        fontFamily: FONT_FAMILY,
                        fontWeight: 600,
                        fontSize: 16,
                        color: stillInTop12 ? COLORS.deepBlue : COLORS.muted,
                      }}
                    >
                      {stillInTop12
                        ? `#${stillInTop12.rank} in ${formatMonth(
                            latestMonthEntry.month
                          )}`
                        : `Outside Top 12`}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div
          style={{
            flex: 1,
            backgroundColor: COLORS.card,
            borderRadius: 26,
            border: `2.5px solid ${COLORS.deepBlue}`,
            padding: "28px 28px",
            boxShadow: "0 12px 28px rgba(9, 97, 187, 0.10)",
          }}
        >
          <div
            style={{
              padding: "10px 16px",
              borderRadius: 12,
              backgroundColor: COLORS.deepBlue,
              fontFamily: FONT_FAMILY,
              fontWeight: 700,
              fontSize: 21,
              color: "#FFFFFF",
              textTransform: "uppercase",
              letterSpacing: "0.04em",
              marginBottom: 22,
            }}
          >
            {formatMonth(latestMonthEntry.month)} · Ranks #7–#12
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            {octLower.map((entry, idx) => {
              const rank = idx + 7;
              const wasInNov = getMakeStat(firstMonthEntry, entry.make);
              const rowEnter = spring({
                frame: Math.max(0, frame - 10 - idx * 4),
                fps,
                config: { damping: 200 },
              });
              return (
                <div
                  key={entry.make}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    padding: "14px 16px",
                    borderRadius: 14,
                    backgroundColor: wasInNov ? COLORS.bg : COLORS.subtleBg,
                    opacity: rowEnter,
                    transform: `translateX(${(1 - rowEnter) * 18}px)`,
                  }}
                >
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 14 }}
                  >
                    <span
                      style={{
                        fontFamily: FONT_FAMILY,
                        fontWeight: 800,
                        fontSize: 22,
                        color: COLORS.deepBlue,
                        width: 44,
                      }}
                    >
                      #{rank}
                    </span>
                    <span
                      style={{
                        fontFamily: FONT_FAMILY,
                        fontWeight: 800,
                        fontSize: 25,
                        color: COLORS.ink,
                      }}
                    >
                      {formatMake(entry.make)}
                    </span>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div
                      style={{
                        fontFamily: FONT_FAMILY,
                        fontWeight: 800,
                        fontSize: 24,
                        color: COLORS.ink,
                      }}
                    >
                      {formatNumber(entry.rolling12)}
                    </div>
                    <div
                      style={{
                        fontFamily: FONT_FAMILY,
                        fontWeight: 700,
                        fontSize: 16,
                        color: wasInNov ? COLORS.muted : COLORS.deepBlue,
                      }}
                    >
                      {wasInNov
                        ? `#${wasInNov.rank} in ${formatMonth(
                            firstMonthEntry.month
                          )}`
                        : "New in Top 12"}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div
        style={{
          backgroundColor: COLORS.ink,
          borderRadius: 24,
          padding: "24px 30px",
          display: "flex",
          justifyContent: "space-between",
          gap: 20,
        }}
      >
        {lowerOvertakes.map((ov, i) => (
          <div
            key={i}
            style={{
              flex: 1,
              borderLeft: i > 0 ? `1.5px solid ${COLORS.muted}` : "none",
              paddingLeft: i > 0 ? 20 : 0,
            }}
          >
            <div
              style={{
                fontFamily: FONT_FAMILY,
                fontWeight: 700,
                fontSize: 18,
                color: COLORS.lightBlue,
                textTransform: "uppercase",
                marginBottom: 6,
              }}
            >
              {formatMonth(ov.month)} · Rank #{ov.newRank}
            </div>
            <div
              style={{
                fontFamily: FONT_FAMILY,
                fontWeight: 800,
                fontSize: 22,
                color: "#FFFFFF",
                marginBottom: 4,
              }}
            >
              {formatMake(ov.make)} passed {formatMake(ov.passed)}
            </div>
            <div
              style={{
                fontFamily: FONT_FAMILY,
                fontWeight: 600,
                fontSize: 19,
                color: "#CFDFF2",
              }}
            >
              {formatNumber(ov.total)} vs {formatNumber(ov.otherTotal)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const Scene4FullRanking: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const headerEnter = spring({ frame, fps, config: { damping: 200 } });
  const maxVal = latestMonthEntry.top[0].rolling12;

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        height: "100%",
        justifyContent: "space-between",
      }}
    >
      <div
        style={{
          opacity: headerEnter,
          transform: `translateY(${(1 - headerEnter) * 16}px)`,
        }}
      >
        <div
          style={{
            display: "inline-block",
            padding: "8px 16px",
            borderRadius: 8,
            backgroundColor: COLORS.subtleBg,
            color: COLORS.deepBlue,
            fontFamily: FONT_FAMILY,
            fontWeight: 700,
            fontSize: 20,
            letterSpacing: "0.05em",
            textTransform: "uppercase",
            marginBottom: 12,
          }}
        >
          Full Top 12 Leaderboard · {formatMonth(latestMonthEntry.month)}
        </div>
        <div
          style={{
            fontFamily: FONT_FAMILY,
            fontWeight: 800,
            fontSize: 50,
            lineHeight: 1.1,
            letterSpacing: "-0.025em",
            color: COLORS.ink,
            marginBottom: 8,
          }}
        >
          Singapore&apos;s Top 12 Car Makes
        </div>
        <div
          style={{
            fontFamily: FONT_FAMILY,
            fontWeight: 500,
            fontSize: 24,
            color: COLORS.muted,
          }}
        >
          Rolling 12-month registrations to {formatMonth(latestMonthEntry.month)}{" "}
          vs {formatMonth(firstMonthEntry.month)}
        </div>
      </div>

      <div
        style={{
          backgroundColor: COLORS.card,
          borderRadius: 28,
          border: `2px solid ${COLORS.border}`,
          padding: "24px 30px",
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        {latestMonthEntry.top.map((item, idx) => {
          const rank = idx + 1;
          const prevStat = getMakeStat(firstMonthEntry, item.make);
          const rowAnim = spring({
            frame: Math.max(0, frame - 4 - idx * 2),
            fps,
            config: { damping: 200 },
          });
          const isLeader = rank === 1;
          const isNew = !prevStat;

          const barColor = isLeader
            ? COLORS.deepBlue
            : isNew
            ? COLORS.tealAccent
            : COLORS.ink;

          return (
            <div
              key={item.make}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                height: 76,
                padding: "0 14px",
                borderRadius: 14,
                backgroundColor: isLeader
                  ? COLORS.subtleBg
                  : idx % 2 === 1
                  ? COLORS.bg
                  : "transparent",
                opacity: rowAnim,
              }}
            >
              <div
                style={{
                  width: 52,
                  height: 44,
                  borderRadius: 10,
                  backgroundColor: isLeader ? COLORS.deepBlue : COLORS.softSlate,
                  color: isLeader ? "#FFFFFF" : COLORS.ink,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontFamily: FONT_FAMILY,
                  fontWeight: 800,
                  fontSize: 22,
                  flexShrink: 0,
                }}
              >
                #{rank}
              </div>

              <div
                style={{
                  width: 195,
                  fontFamily: FONT_FAMILY,
                  fontWeight: 800,
                  fontSize: 24,
                  color: COLORS.ink,
                  flexShrink: 0,
                }}
              >
                {formatMake(item.make)}
              </div>

              <div
                style={{
                  flex: 1,
                  display: "flex",
                  alignItems: "center",
                  gap: 14,
                }}
              >
                <div
                  style={{
                    height: 30,
                    width: `${Math.max(
                      18,
                      (item.rolling12 / maxVal) * 300 * rowAnim
                    )}px`,
                    borderRadius: 7,
                    backgroundColor: barColor,
                  }}
                />
                <span
                  style={{
                    fontFamily: FONT_FAMILY,
                    fontWeight: 800,
                    fontSize: 25,
                    color: COLORS.ink,
                  }}
                >
                  {formatNumber(item.rolling12)}
                </span>
              </div>

              <div
                style={{
                  width: 215,
                  textAlign: "right",
                  flexShrink: 0,
                }}
              >
                {prevStat ? (
                  <span
                    style={{
                      fontFamily: FONT_FAMILY,
                      fontWeight: 600,
                      fontSize: 19,
                      color: COLORS.muted,
                    }}
                  >
                    {formatMonth(firstMonthEntry.month)}: #{prevStat.rank} ·{" "}
                    {formatNumber(prevStat.rolling12)}
                  </span>
                ) : (
                  <span
                    style={{
                      display: "inline-block",
                      padding: "5px 12px",
                      borderRadius: 8,
                      backgroundColor: "#E0F4F7",
                      color: COLORS.tealAccent,
                      fontFamily: FONT_FAMILY,
                      fontWeight: 700,
                      fontSize: 18,
                    }}
                  >
                    New in Top 12
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const Video: React.FC = () => {
  const frame = useCurrentFrame();
  const sceneIndex = Math.min(3, Math.floor(frame / 120));

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bg,
        padding: "48px 52px 44px 52px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        fontFamily: FONT_FAMILY,
      }}
    >
      <BrandHeader sceneIndex={sceneIndex} />

      <div style={{ flex: 1, position: "relative", margin: "28px 0" }}>
        <Sequence from={0} durationInFrames={120}>
          <Scene1Overtake />
        </Sequence>
        <Sequence from={120} durationInFrames={120}>
          <Scene2PodiumChase />
        </Sequence>
        <Sequence from={240} durationInFrames={120}>
          <Scene3NewWave />
        </Sequence>
        <Sequence from={360} durationInFrames={120}>
          <Scene4FullRanking />
        </Sequence>
      </div>

      <BrandFooter />
    </AbsoluteFill>
  );
};

export const Infographic: React.FC = () => {
  const bydStart = getMakeStat(firstMonthEntry, "BYD")!;
  const bydEnd = getMakeStat(latestMonthEntry, "BYD")!;
  const toyotaStart = getMakeStat(firstMonthEntry, "TOYOTA")!;
  const toyotaEnd = getMakeStat(latestMonthEntry, "TOYOTA")!;
  const teslaStart = getMakeStat(firstMonthEntry, "TESLA")!;
  const teslaEnd = getMakeStat(latestMonthEntry, "TESLA")!;

  const bydSeries = getSeries("BYD").map((v) => v ?? 0);
  const toyotaSeries = getSeries("TOYOTA").map((v) => v ?? 0);
  const teslaSeries = getSeries("TESLA").map((v) => v ?? 0);

  const chartW = 936;
  const chartH = 240;
  const padL = 24;
  const padR = 24;
  const padT = 30;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const minVal = 1800;
  const maxVal = 14500;

  const getX = (i: number) =>
    padL + (i / (monthsData.length - 1)) * plotW;
  const getY = (val: number) =>
    padT + plotH - ((val - minVal) / (maxVal - minVal)) * plotH;

  const buildPath = (series: number[]) =>
    series
      .map((v, i) => `${i === 0 ? "M" : "L"} ${getX(i).toFixed(1)} ${getY(v).toFixed(1)}`)
      .join(" ");

  const overtakeIdx = monthsData.findIndex(
    (m) => m.month === bydOvertake.month
  );
  const ovX = getX(overtakeIdx);
  const ovY = getY(bydOvertake.total);

  const maxRankBar = latestMonthEntry.top[0].rolling12;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.bg,
        padding: "34px 44px 30px 44px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        fontFamily: FONT_FAMILY,
      }}
    >
      <div>
        <BrandHeader compact />
        <div
          style={{
            marginTop: 14,
            fontFamily: FONT_FAMILY,
            fontWeight: 800,
            fontSize: 36,
            lineHeight: 1.12,
            letterSpacing: "-0.025em",
            color: COLORS.ink,
          }}
        >
          BYD Reaches {formatNumber(bydEnd.rolling12)} as Singapore&apos;s Top
          12 Reshuffles
        </div>
        <div
          style={{
            marginTop: 6,
            fontFamily: FONT_FAMILY,
            fontWeight: 500,
            fontSize: 19,
            color: COLORS.muted,
          }}
        >
          Rolling 12-month new car registrations by make (
          {formatMonth(firstMonthEntry.month)} –{" "}
          {formatMonth(latestMonthEntry.month)})
        </div>
      </div>

      <div
        style={{
          backgroundColor: COLORS.card,
          borderRadius: 20,
          border: `1.5px solid ${COLORS.border}`,
          padding: "18px 26px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 6,
          }}
        >
          <span
            style={{
              fontFamily: FONT_FAMILY,
              fontWeight: 700,
              fontSize: 16,
              letterSpacing: "0.05em",
              textTransform: "uppercase",
              color: COLORS.ink,
            }}
          >
            Top 3 Trajectory ({formatMonth(firstMonthEntry.month)} –{" "}
            {formatMonth(latestMonthEntry.month)})
          </span>
          <div style={{ display: "flex", gap: 20 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <div
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: COLORS.deepBlue,
                }}
              />
              <span
                style={{
                  fontFamily: FONT_FAMILY,
                  fontWeight: 700,
                  fontSize: 15,
                  color: COLORS.ink,
                }}
              >
                BYD (#1)
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <div
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: COLORS.muted,
                }}
              />
              <span
                style={{
                  fontFamily: FONT_FAMILY,
                  fontWeight: 700,
                  fontSize: 15,
                  color: COLORS.muted,
                }}
              >
                Toyota (#2)
              </span>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <div
                style={{
                  width: 12,
                  height: 12,
                  borderRadius: 6,
                  backgroundColor: COLORS.tealAccent,
                }}
              />
              <span
                style={{
                  fontFamily: FONT_FAMILY,
                  fontWeight: 700,
                  fontSize: 15,
                  color: COLORS.tealAccent,
                }}
              >
                Tesla (#3)
              </span>
            </div>
          </div>
        </div>

        <svg width={chartW} height={chartH} style={{ overflow: "visible" }}>
          {[0, 7, 16, 23].map((idx) => (
            <g key={idx}>
              <line
                x1={getX(idx)}
                y1={padT}
                x2={getX(idx)}
                y2={padT + plotH}
                stroke={COLORS.border}
                strokeDasharray="4 4"
                strokeWidth={1.2}
              />
              <text
                x={getX(idx)}
                y={chartH - 6}
                textAnchor={
                  idx === 0 ? "start" : idx === 23 ? "end" : "middle"
                }
                fontFamily={FONT_FAMILY}
                fontWeight={600}
                fontSize={14}
                fill={COLORS.muted}
              >
                {formatMonth(monthsData[idx].month)}
              </text>
            </g>
          ))}

          <path
            d={buildPath(toyotaSeries)}
            fill="none"
            stroke={COLORS.muted}
            strokeWidth={4}
            strokeLinecap="round"
          />
          <path
            d={buildPath(teslaSeries)}
            fill="none"
            stroke={COLORS.tealAccent}
            strokeWidth={4}
            strokeLinecap="round"
          />
          <path
            d={buildPath(bydSeries)}
            fill="none"
            stroke={COLORS.deepBlue}
            strokeWidth={5.5}
            strokeLinecap="round"
          />

          <circle
            cx={getX(0)}
            cy={getY(toyotaStart.rolling12)}
            r={5}
            fill={COLORS.muted}
          />
          <text
            x={getX(0) + 8}
            y={getY(toyotaStart.rolling12) - 8}
            fontFamily={FONT_FAMILY}
            fontWeight={700}
            fontSize={14}
            fill={COLORS.muted}
          >
            {formatNumber(toyotaStart.rolling12)}
          </text>

          <circle
            cx={getX(0)}
            cy={getY(bydStart.rolling12)}
            r={5}
            fill={COLORS.deepBlue}
          />
          <text
            x={getX(0) + 8}
            y={getY(bydStart.rolling12) + 18}
            fontFamily={FONT_FAMILY}
            fontWeight={700}
            fontSize={14}
            fill={COLORS.deepBlue}
          >
            {formatNumber(bydStart.rolling12)}
          </text>

          <circle
            cx={getX(0)}
            cy={getY(teslaStart.rolling12)}
            r={5}
            fill={COLORS.tealAccent}
          />
          <text
            x={getX(0) + 8}
            y={getY(teslaStart.rolling12) - 8}
            fontFamily={FONT_FAMILY}
            fontWeight={700}
            fontSize={14}
            fill={COLORS.tealAccent}
          >
            {formatNumber(teslaStart.rolling12)}
          </text>

          <circle
            cx={getX(23)}
            cy={getY(bydEnd.rolling12)}
            r={6.5}
            fill={COLORS.deepBlue}
          />
          <text
            x={getX(23) - 10}
            y={getY(bydEnd.rolling12) + 5}
            textAnchor="end"
            fontFamily={FONT_FAMILY}
            fontWeight={800}
            fontSize={16}
            fill={COLORS.deepBlue}
          >
            {formatNumber(bydEnd.rolling12)}
          </text>

          <circle
            cx={getX(23)}
            cy={getY(toyotaEnd.rolling12)}
            r={6}
            fill={COLORS.muted}
          />
          <text
            x={getX(23) - 10}
            y={getY(toyotaEnd.rolling12) - 8}
            textAnchor="end"
            fontFamily={FONT_FAMILY}
            fontWeight={800}
            fontSize={15}
            fill={COLORS.ink}
          >
            {formatNumber(toyotaEnd.rolling12)}
          </text>

          <circle
            cx={getX(23)}
            cy={getY(teslaEnd.rolling12)}
            r={6}
            fill={COLORS.tealAccent}
          />
          <text
            x={getX(23) - 10}
            y={getY(teslaEnd.rolling12) + 18}
            textAnchor="end"
            fontFamily={FONT_FAMILY}
            fontWeight={800}
            fontSize={15}
            fill={COLORS.tealAccent}
          >
            {formatNumber(teslaEnd.rolling12)}
          </text>

          <circle
            cx={ovX}
            cy={ovY}
            r={7}
            fill={COLORS.ink}
            stroke="#FFFFFF"
            strokeWidth={2.5}
          />
          <rect
            x={ovX - 110}
            y={ovY - 56}
            width={250}
            height={42}
            rx={8}
            fill={COLORS.ink}
          />
          <text
            x={ovX + 15}
            y={ovY - 37}
            textAnchor="middle"
            fontFamily={FONT_FAMILY}
            fontWeight={700}
            fontSize={12}
            fill={COLORS.lightBlue}
          >
            {formatMonth(bydOvertake.month).toUpperCase()} · #1 OVERTAKE
          </text>
          <text
            x={ovX + 15}
            y={ovY - 21}
            textAnchor="middle"
            fontFamily={FONT_FAMILY}
            fontWeight={800}
            fontSize={13.5}
            fill="#FFFFFF"
          >
            BYD {formatNumber(bydOvertake.total)} vs Toyota{" "}
            {formatNumber(bydOvertake.otherTotal)}
          </text>
        </svg>

        <div
          style={{
            display: "flex",
            gap: 12,
            marginTop: 8,
            paddingTop: 10,
            borderTop: `1px solid ${COLORS.border}`,
          }}
        >
          {[
            {
              tag: `${formatMonth(bydOvertake.month)} · #${bydOvertake.newRank}`,
              text: `BYD (${formatNumber(bydOvertake.total)}) passed Toyota (${formatNumber(
                bydOvertake.otherTotal
              )})`,
            },
            {
              tag: `${formatMonth(teslaPassedBmw.month)} · #${teslaPassedBmw.newRank}`,
              text: `Tesla (${formatNumber(teslaPassedBmw.total)}) passed BMW (${formatNumber(
                teslaPassedBmw.otherTotal
              )})`,
            },
            {
              tag: `${formatMonth(cheryPassedGac.month)} · #${cheryPassedGac.newRank}`,
              text: `Chery (${formatNumber(cheryPassedGac.total)}) passed GAC (${formatNumber(
                cheryPassedGac.otherTotal
              )})`,
            },
          ].map((chip, i) => (
            <div
              key={i}
              style={{
                flex: 1,
                backgroundColor: COLORS.bg,
                borderRadius: 10,
                padding: "8px 12px",
              }}
            >
              <div
                style={{
                  fontFamily: FONT_FAMILY,
                  fontWeight: 700,
                  fontSize: 12,
                  color: COLORS.deepBlue,
                  textTransform: "uppercase",
                }}
              >
                {chip.tag}
              </div>
              <div
                style={{
                  fontFamily: FONT_FAMILY,
                  fontWeight: 700,
                  fontSize: 14,
                  color: COLORS.ink,
                  marginTop: 2,
                }}
              >
                {chip.text}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div
        style={{
          backgroundColor: COLORS.card,
          borderRadius: 20,
          border: `1.5px solid ${COLORS.border}`,
          padding: "18px 26px",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 10,
          }}
        >
          <span
            style={{
              fontFamily: FONT_FAMILY,
              fontWeight: 700,
              fontSize: 16,
              letterSpacing: "0.05em",
              textTransform: "uppercase",
              color: COLORS.ink,
            }}
          >
            {formatMonth(latestMonthEntry.month)} Top 12 Ranking — Rolling
            12-Month Registrations
          </span>
          <span
            style={{
              fontFamily: FONT_FAMILY,
              fontWeight: 700,
              fontSize: 14,
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              color: COLORS.muted,
            }}
          >
            {formatMonth(firstMonthEntry.month)} Standing
          </span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          {latestMonthEntry.top.map((item, idx) => {
            const rank = idx + 1;
            const prevStat = getMakeStat(firstMonthEntry, item.make);
            const isLeader = rank === 1;
            const isNew = !prevStat;

            const barColor = isLeader
              ? COLORS.deepBlue
              : isNew
              ? COLORS.tealAccent
              : COLORS.ink;

            return (
              <div
                key={item.make}
                style={{
                  display: "flex",
                  alignItems: "center",
                  height: 41,
                  padding: "0 10px",
                  borderRadius: 9,
                  backgroundColor: isLeader
                    ? COLORS.subtleBg
                    : idx % 2 === 1
                    ? COLORS.bg
                    : "transparent",
                }}
              >
                <div
                  style={{
                    width: 38,
                    height: 28,
                    borderRadius: 7,
                    backgroundColor: isLeader
                      ? COLORS.deepBlue
                      : COLORS.softSlate,
                    color: isLeader ? "#FFFFFF" : COLORS.ink,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontFamily: FONT_FAMILY,
                    fontWeight: 800,
                    fontSize: 15,
                    marginRight: 12,
                    flexShrink: 0,
                  }}
                >
                  #{rank}
                </div>

                <div
                  style={{
                    width: 160,
                    fontFamily: FONT_FAMILY,
                    fontWeight: 800,
                    fontSize: 17,
                    color: COLORS.ink,
                    flexShrink: 0,
                  }}
                >
                  {formatMake(item.make)}
                </div>

                <div
                  style={{
                    flex: 1,
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                  }}
                >
                  <div
                    style={{
                      height: 20,
                      width: `${Math.max(
                        14,
                        (item.rolling12 / maxRankBar) * 390
                      )}px`,
                      backgroundColor: barColor,
                      borderRadius: 5,
                    }}
                  />
                  <span
                    style={{
                      fontFamily: FONT_FAMILY,
                      fontWeight: 800,
                      fontSize: 17,
                      color: COLORS.ink,
                    }}
                  >
                    {formatNumber(item.rolling12)}
                  </span>
                </div>

                <div
                  style={{
                    width: 210,
                    textAlign: "right",
                    flexShrink: 0,
                  }}
                >
                  {prevStat ? (
                    <span
                      style={{
                        fontFamily: FONT_FAMILY,
                        fontWeight: 600,
                        fontSize: 15,
                        color: COLORS.muted,
                      }}
                    >
                      #{prevStat.rank} · {formatNumber(prevStat.rolling12)}
                    </span>
                  ) : (
                    <span
                      style={{
                        padding: "3px 10px",
                        borderRadius: 6,
                        backgroundColor: "#E0F4F7",
                        color: COLORS.tealAccent,
                        fontFamily: FONT_FAMILY,
                        fontWeight: 700,
                        fontSize: 13.5,
                      }}
                    >
                      New in Top 12
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <BrandFooter compact />
    </AbsoluteFill>
  );
};
