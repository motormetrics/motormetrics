"use client";

import { Label, ListBox, NumberField, Select } from "@heroui/react";
import { Segment } from "@heroui-pro/react";
import { formatCurrency } from "@motormetrics/utils/format-currency";
import { CalculatorPanel } from "@web/app/(main)/(dashboard)/cars/parf/components/calculator-panel";
import {
  AGE_BRACKETS,
  PARF_SCHEDULES,
  SGD_FORMAT,
  scheduleRate,
  scheduleRebate,
} from "@web/app/(main)/(dashboard)/cars/parf/components/parf-rates";
import posthog from "posthog-js";
import { useState } from "react";

const formatPercent = (rate: number) => `${(rate * 100).toFixed(0)}%`;

/**
 * The COE the car is on. The rebate is pro-rated over the months that were
 * paid for, so half the PQP buys 60 of them.
 */
const COE_TERMS = [
  { id: "first", isRenewed: false, label: "First COE", months: 120 },
  { id: "renewed-10", isRenewed: true, label: "Renewed 10 years", months: 120 },
  { id: "renewed-5", isRenewed: true, label: "Renewed 5 years", months: 60 },
] as const;

const OVER_TEN_YEARS = AGE_BRACKETS[AGE_BRACKETS.length - 1];

const toNumber = (value: number) => (Number.isFinite(value) ? value : 0);

/**
 * The PARF and COE rebate calculator: the car and its COE on the left, and
 * beside them the deregistration value, the two rebates it adds up, and the
 * PARF rebate the entered ARF earns at every age. Everything is
 * client-rendered from fixed rates and lands in the static shell with the
 * defaults.
 */
export function PARFCalculator() {
  const [arf, setArf] = useState(80_000);
  const [bracketKey, setBracketKey] = useState("0");
  // The middle schedule: nearly every car on the road predates Budget 2026.
  const [scheduleKey, setScheduleKey] = useState<string>(PARF_SCHEDULES[1].key);

  const [premium, setPremium] = useState(100_000);
  const [enteredMonths, setEnteredMonths] = useState(60);
  const [termId, setTermId] = useState<string>("first");

  const term = COE_TERMS.find(({ id }) => id === termId) ?? COE_TERMS[0];
  // A COE is renewed at the 10-year mark, past the age LTA pays PARF for.
  const bracket = term.isRenewed
    ? OVER_TEN_YEARS
    : (AGE_BRACKETS[Number(bracketKey)] ?? AGE_BRACKETS[0]);
  const schedule =
    PARF_SCHEDULES.find(({ key }) => key === scheduleKey) ?? PARF_SCHEDULES[1];
  const rate = scheduleRate(bracket, schedule);
  const rebate = scheduleRebate(arf, bracket, schedule);
  const monthsLeft = Math.min(enteredMonths, term.months);
  const coeRebate = (premium * monthsLeft) / term.months;

  const capture = (field: string, label = bracket.label) =>
    posthog.capture("parf_calculator_used", { bracket: label, field });

  const figures = [
    {
      label: "Estimated deregistration value",
      value: formatCurrency(rebate + coeRebate),
      note: "PARF rebate plus COE rebate",
    },
    {
      label: "PARF rebate",
      value: formatCurrency(rebate),
      note:
        rate === 0
          ? "None over 10 years old"
          : `${formatPercent(rate)} of ARF, ${schedule.cap === null ? "no cap" : `up to ${formatCurrency(schedule.cap)}`}`,
    },
    {
      label: "COE rebate",
      value: formatCurrency(coeRebate),
      note: `${monthsLeft} of ${term.months} months unused`,
    },
  ];

  // Bars are scaled to the youngest bracket, which pays the highest rate.
  const largestRebate = Math.max(
    scheduleRebate(arf, AGE_BRACKETS[0], schedule),
    1,
  );
  const rows = AGE_BRACKETS.map((ageBracket) => {
    const amount = scheduleRebate(arf, ageBracket, schedule);
    return {
      amount: formatCurrency(amount),
      fraction: amount / largestRebate,
      isActive: ageBracket.key === bracket.key,
      label: ageBracket.label,
      rate: formatPercent(scheduleRate(ageBracket, schedule)),
    };
  });

  return (
    <CalculatorPanel
      amountHeading="PARF rebate"
      figures={figures}
      labelHeading="Age at deregistration"
      note="The PARF rebate is the ARF paid times the rate for the car's age, up to the cap for when its COE was obtained. The COE rebate is the amount paid for the COE, pro-rated by the months left. Check your exact figures on OneMotoring."
      rows={rows}
    >
      <NumberField
        formatOptions={SGD_FORMAT}
        fullWidth
        maxValue={1_000_000}
        minValue={0}
        onBlur={() => capture("arf")}
        onChange={(value) => setArf(toNumber(value))}
        value={arf}
      >
        <Label>ARF paid</Label>
        <NumberField.Group>
          <NumberField.Input />
        </NumberField.Group>
      </NumberField>
      <Select
        fullWidth
        onChange={(key) => {
          if (!key) return;
          capture("schedule");
          setScheduleKey(String(key));
        }}
        value={scheduleKey}
      >
        <Label>COE obtained</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {PARF_SCHEDULES.map(({ key, label }) => (
              <ListBox.Item id={key} key={key} textValue={label}>
                {label}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>
      <Select
        fullWidth
        isDisabled={term.isRenewed}
        onChange={(key) => {
          if (!key) return;
          capture("bracket", AGE_BRACKETS[Number(key)]?.label);
          setBracketKey(String(key));
        }}
        value={bracket.key}
      >
        <Label>Age at deregistration</Label>
        <Select.Trigger>
          <Select.Value />
          <Select.Indicator />
        </Select.Trigger>
        <Select.Popover>
          <ListBox>
            {AGE_BRACKETS.map(({ key, label }) => (
              <ListBox.Item id={key} key={key} textValue={label}>
                {label}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            ))}
          </ListBox>
        </Select.Popover>
      </Select>
      <Segment
        aria-label="COE"
        className="w-full"
        onSelectionChange={(key) => {
          setTermId(String(key));
          capture("coe_term");
        }}
        selectedKey={termId}
        size="md"
        variant="ghost"
      >
        {COE_TERMS.map(({ id, label }) => (
          <Segment.Item className="flex-1 px-1" id={id} key={id}>
            {label}
          </Segment.Item>
        ))}
      </Segment>
      <NumberField
        formatOptions={SGD_FORMAT}
        fullWidth
        maxValue={1_000_000}
        minValue={0}
        onBlur={() => capture("coe_premium")}
        onChange={(value) => setPremium(toNumber(value))}
        value={premium}
      >
        <Label>{term.isRenewed ? "PQP paid" : "COE premium paid"}</Label>
        <NumberField.Group>
          <NumberField.Input />
        </NumberField.Group>
      </NumberField>
      <NumberField
        fullWidth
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
    </CalculatorPanel>
  );
}
