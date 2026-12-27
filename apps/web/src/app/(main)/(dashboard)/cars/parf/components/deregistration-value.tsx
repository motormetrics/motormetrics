"use client";

import { Label, NumberField } from "@heroui/react";
import { Segment } from "@heroui-pro/react";
import { formatCurrency } from "@motormetrics/utils/format-currency";
import {
  type ParfResult,
  SGD_FORMAT,
} from "@web/app/(main)/(dashboard)/cars/parf/components/parf-rates";
import { SectionHead, SourceNote } from "@web/components/shared/overview";
import posthog from "posthog-js";
import { useState } from "react";

/**
 * The COE the car is on. The rebate is pro-rated over the months that were
 * paid for, so half the PQP buys 60 of them.
 */
const COE_TERMS = [
  { id: "first", isRenewed: false, label: "First COE", months: 120 },
  { id: "renewed-10", isRenewed: true, label: "Renewed 10 years", months: 120 },
  { id: "renewed-5", isRenewed: true, label: "Renewed 5 years", months: 60 },
] as const;

const toNumber = (value: number) => (Number.isFinite(value) ? value : 0);

/**
 * Figure 3: the PARF rebate plus the COE rebate for the months left on the
 * COE. It asks for the two COE inputs itself, so the calculator in the head
 * stays on the two the PARF rebate needs.
 */
export function DeregistrationValue({
  bracketLabel,
  result,
}: {
  bracketLabel: string;
  result: ParfResult;
}) {
  const [premium, setPremium] = useState(100_000);
  const [enteredMonths, setEnteredMonths] = useState(60);
  const [termId, setTermId] = useState<string>("first");

  const term = COE_TERMS.find(({ id }) => id === termId) ?? COE_TERMS[0];
  const monthsLeft = Math.min(enteredMonths, term.months);
  const coeRebate = (premium * monthsLeft) / term.months;
  // A COE is renewed at the 10-year mark, past the age LTA pays PARF for.
  const newRebate = term.isRenewed ? 0 : result.newRebate;
  const oldRebate = term.isRenewed ? 0 : result.oldRebate;
  const paidLabel = term.isRenewed ? "PQP paid" : "COE premium paid";
  const capture = (field: string) =>
    posthog.capture("parf_calculator_used", { bracket: bracketLabel, field });

  const stats = [
    {
      label: "COE rebate",
      note: `${monthsLeft} of ${term.months} months unused`,
      value: formatCurrency(coeRebate),
    },
    {
      label: "PARF rebate",
      note: term.isRenewed
        ? "none once a car is over 10 years old"
        : "after Budget 2026",
      value: formatCurrency(newRebate),
    },
    {
      label: "Before Budget 2026",
      note: "COEs up to the 1st February 2026 exercise",
      value: formatCurrency(coeRebate + oldRebate),
    },
    {
      label: "Difference",
      note: "less under the new schedule",
      value: formatCurrency(oldRebate - newRebate),
    },
  ];

  return (
    <section className="flex scroll-mt-20 flex-col gap-4" id="parf-dereg">
      <SectionHead
        caption={`PARF rebate of ${formatCurrency(newRebate)} plus a COE rebate of ${formatCurrency(coeRebate)} for ${monthsLeft} of ${term.months} months unused.`}
        eyebrow="Figure 3 · When you deregister"
        title="Deregistration value"
      />
      <div className="flex flex-wrap items-end gap-4 border-border border-t py-4">
        <div className="w-full">
          <Segment
            aria-label="COE"
            className="max-md:w-full"
            onSelectionChange={(key) => {
              setTermId(String(key));
              capture("coe_term");
            }}
            selectedKey={termId}
            size="md"
            variant="ghost"
          >
            {COE_TERMS.map(({ id, label }) => (
              <Segment.Item
                className="px-2 max-md:flex-1 max-md:px-1"
                id={id}
                key={id}
              >
                {label}
              </Segment.Item>
            ))}
          </Segment>
        </div>
        <NumberField
          className="w-60 max-md:w-full"
          formatOptions={SGD_FORMAT}
          maxValue={1_000_000}
          minValue={0}
          onBlur={() => capture("coe_premium")}
          onChange={(value) => setPremium(toNumber(value))}
          value={premium}
        >
          <Label>{paidLabel}</Label>
          <NumberField.Group>
            <NumberField.Input />
          </NumberField.Group>
        </NumberField>
        <NumberField
          className="w-44 max-md:w-full"
          maxValue={term.months}
          minValue={0}
          onBlur={() => capture("months_left")}
          onChange={(value) => setEnteredMonths(toNumber(value))}
          value={monthsLeft}
        >
          <Label>Months left on COE</Label>
          <NumberField.Group>
            <NumberField.Input />
          </NumberField.Group>
        </NumberField>
      </div>
      <div className="grid gap-6 lg:grid-cols-2 lg:items-end lg:gap-16">
        <div className="flex min-w-0 flex-col gap-2">
          <span className="text-foreground text-sm">
            <span className="font-semibold text-foreground">
              Estimated deregistration value
            </span>{" "}
            · after Budget 2026
          </span>
          <span
            aria-live="polite"
            className="font-extrabold text-4xl tabular-nums leading-none tracking-tight md:text-5xl"
          >
            {formatCurrency(coeRebate + newRebate)}
          </span>
          <SourceNote className="tabular-nums">
            {formatCurrency(premium)} {paidLabel} × {monthsLeft} ÷ {term.months}{" "}
            months
            {term.isRenewed
              ? ". Assumes the car is over 10 years old, so it gets no PARF rebate"
              : ", plus the PARF rebate above"}
          </SourceNote>
        </div>
        <dl className="grid grid-cols-2 gap-x-6 border-separator border-t">
          {stats.map(({ label, note, value }) => (
            <div className="flex flex-col gap-1 py-4" key={label}>
              <dt className="font-semibold text-muted text-xs">{label}</dt>
              <dd className="font-semibold text-xl tabular-nums">{value}</dd>
              <dd className="text-muted text-xs tabular-nums">{note}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
