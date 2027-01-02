"use client";

import { cn } from "@heroui/react";
import { Segment } from "@heroui-pro/react";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import posthog from "posthog-js";
import { useTransition } from "react";

/**
 * The page's switches: which renewal term the figures are quoted for, and what
 * the trend chart plots.
 *
 * `shallow: false` throughout, so the server re-renders the report against the
 * new selection and no rate data crosses into the client bundle.
 *
 * The parsers are restated here rather than imported from `search-params.ts`
 * because a `"use client"` module cannot hand plain values back to a server
 * component.
 */
const TERMS = ["5", "10"] as const;
const TREND_VIEWS = [
  { id: "rate", label: "Rate" },
  { id: "renewals", label: "Renewals" },
] as const;

/** In the filters panel each switch spans the row and its items share the width. */
const SEGMENT_CLASS = "w-full";
const SEGMENT_ITEM_CLASS = "flex-1 px-2";

/**
 * Whether the figures are quoted for a five- or ten-year renewal.
 *
 * A ten-year renewal costs the full PQP and a five-year renewal half of it, so
 * this scales every money figure on the page rather than filtering anything.
 */
export function TermTabs() {
  const [isPending, startTransition] = useTransition();
  const [term, setTerm] = useQueryState(
    "term",
    parseAsStringLiteral(TERMS)
      .withDefault("10")
      .withOptions({ shallow: false, startTransition }),
  );

  return (
    <Segment
      aria-label="Renewal term"
      className={cn(SEGMENT_CLASS, isPending && "opacity-70")}
      onSelectionChange={(key) => {
        posthog.capture("dashboard_filter_changed", {
          filter: "term",
          value: key,
        });
        setTerm(key as (typeof TERMS)[number]);
      }}
      selectedKey={term}
      size="md"
      variant="ghost"
    >
      {TERMS.map((option) => (
        <Segment.Item className={SEGMENT_ITEM_CLASS} id={option} key={option}>
          {option}-year
        </Segment.Item>
      ))}
    </Segment>
  );
}

/**
 * What the trend chart plots: the published PQP, or how many COEs were renewed
 * each month. It changes only that figure, so it sits in the figure's head
 * rather than with the page's filters.
 */
export function TrendViewTabs() {
  const [isPending, startTransition] = useTransition();
  const [trend, setTrend] = useQueryState(
    "trend",
    parseAsStringLiteral(TREND_VIEWS.map(({ id }) => id))
      .withDefault("rate")
      .withOptions({ shallow: false, startTransition }),
  );

  return (
    <Segment
      aria-label="Trend chart measure"
      className={cn(isPending && "opacity-70")}
      onSelectionChange={(key) => {
        posthog.capture("dashboard_filter_changed", {
          filter: "trend",
          value: key,
        });
        setTrend(key as (typeof TREND_VIEWS)[number]["id"]);
      }}
      selectedKey={trend}
      size="md"
      variant="ghost"
    >
      {TREND_VIEWS.map(({ id, label }) => (
        <Segment.Item className="px-2" id={id} key={id}>
          {label}
        </Segment.Item>
      ))}
    </Segment>
  );
}
