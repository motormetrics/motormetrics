// The one type scale every social post uses. Generated compositions import
// it and choose layout and story, never sizes. Relative imports only:
// Remotion bundles this folder itself.
import { loadFont } from "@remotion/fonts";
import type { CSSProperties, ReactNode } from "react";
import bold from "../../assets/fonts/Geist-Bold.ttf";
import extraBold from "../../assets/fonts/Geist-ExtraBold.ttf";
import medium from "../../assets/fonts/Geist-Medium.ttf";
import semiBold from "../../assets/fonts/Geist-SemiBold.ttf";

export const family = "Geist";
loadFont({ family, url: medium, weight: "500" });
loadFont({ family, url: semiBold, weight: "600" });
loadFont({ family, url: bold, weight: "700" });
loadFont({ family, url: extraBold, weight: "800" });

export const colour = {
  ink: "#062F5C",
  blue: "#0961BB",
  light: "#8DBBF0",
  mute: "#486985",
  rule: "#E3EAF2",
  ground: "#FFFFFF",
};

// Sizes in px on a 1080-wide canvas, about 3 px to a phone point. A scene
// uses one display figure at most and three text levels; caption is the
// smallest text allowed.
export const type = {
  display: {
    fontSize: 240,
    fontWeight: 800,
    lineHeight: 0.95,
    letterSpacing: "-0.045em",
  },
  headline: {
    fontSize: 96,
    fontWeight: 800,
    lineHeight: 1.04,
    letterSpacing: "-0.03em",
  },
  title: {
    fontSize: 52,
    fontWeight: 700,
    lineHeight: 1.15,
    letterSpacing: "-0.015em",
  },
  body: {
    fontSize: 40,
    fontWeight: 500,
    lineHeight: 1.35,
    letterSpacing: "-0.005em",
  },
  caption: {
    fontSize: 32,
    fontWeight: 500,
    lineHeight: 1.3,
    letterSpacing: "0em",
  },
} satisfies Record<string, CSSProperties>;

export type Level = keyof typeof type;

// Instagram lays its header over the top of a Reel and its caption and
// buttons over the bottom and right. Working values: measure against the
// current app before trusting them for a new layout.
export const reelSafe = { top: 250, bottom: 440, left: 72, right: 140 };
export const feedSafe = { top: 72, bottom: 72, left: 72, right: 72 };

export function Text({
  level,
  tone = colour.ink,
  numeric,
  style,
  children,
}: {
  level: Level;
  tone?: string;
  // Tabular figures, so columns line up and counting numbers hold still.
  numeric?: boolean;
  style?: CSSProperties;
  children: ReactNode;
}) {
  return (
    <div
      style={{
        fontFamily: family,
        color: tone,
        ...type[level],
        fontVariantNumeric: numeric ? "tabular-nums" : undefined,
        ...style,
      }}
    >
      {children}
    </div>
  );
}
