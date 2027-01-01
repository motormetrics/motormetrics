"use client";

import { Label, ListBox, NumberField, Select } from "@heroui/react";
import { formatCurrency } from "@motormetrics/utils/format-currency";
import { CalculatorPanel } from "@web/app/(main)/(dashboard)/cars/parf/components/calculator-panel";
import { DeregistrationValue } from "@web/app/(main)/(dashboard)/cars/parf/components/deregistration-value";
import { ParfComparison } from "@web/app/(main)/(dashboard)/cars/parf/components/parf-comparison";
import {
  AGE_BRACKETS,
  calculateParf,
  PARF_SCHEDULES,
  SGD_FORMAT,
  scheduleRate,
  scheduleRebate,
} from "@web/app/(main)/(dashboard)/cars/parf/components/parf-rates";
import { ParfSchedule } from "@web/app/(main)/(dashboard)/cars/parf/components/parf-schedule";
import { Hairline } from "@web/components/shared/overview";
import posthog from "posthog-js";
import { useState } from "react";

const formatPercent = (rate: number) => `${(rate * 100).toFixed(0)}%`;

/**
 * The PARF calculator: the three fields the rebate needs under "Your car", and
 * beside them the estimate, the rebate the entered ARF earns at every age, and
 * the note. The figures beneath read the same state, so they live here too;
 * everything is client-rendered from fixed rates and lands in the static
 * shell with the defaults.
 */
export function PARFCalculator() {
  const [arf, setArf] = useState(80_000);
  const [bracketKey, setBracketKey] = useState("0");
  // The middle schedule: nearly every car on the road predates Budget 2026.
  const [scheduleKey, setScheduleKey] = useState<string>(PARF_SCHEDULES[1].key);

  const bracket = AGE_BRACKETS[Number(bracketKey)] ?? AGE_BRACKETS[0];
  const schedule =
    PARF_SCHEDULES.find(({ key }) => key === scheduleKey) ?? PARF_SCHEDULES[1];
  const capped = calculateParf(arf, bracket);
  // The comparison's "before" bar has no cap for a COE older than the cap.
  const oldRebate =
    schedule.cap === null ? capped.oldUncapped : capped.oldRebate;
  const result = {
    ...capped,
    oldRebate,
    shortfall: oldRebate - capped.newRebate,
  };

  const selectBracket = (key: string) => {
    posthog.capture("parf_calculator_used", {
      bracket: AGE_BRACKETS[Number(key)]?.label,
      field: "bracket",
    });
    setBracketKey(key);
  };

  const rate = scheduleRate(bracket, schedule);
  const rebate = scheduleRebate(arf, bracket, schedule);

  const figures = [
    {
      label: "PARF rebate",
      value: formatCurrency(rebate),
      note:
        rate === 0
          ? "No PARF rebate is given for vehicles over 10 years old."
          : schedule.cap !== null && arf * rate > schedule.cap
            ? `Capped at ${formatCurrency(schedule.cap)}`
            : `${formatPercent(rate)} of the ARF paid`,
    },
    {
      label: "Rebate cap",
      value: schedule.cap === null ? "No cap" : formatCurrency(schedule.cap),
      note: `COE obtained: ${schedule.label}`,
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
    <>
      <CalculatorPanel
        amountHeading="PARF rebate"
        figures={figures}
        labelHeading="Age at deregistration"
        note="How this is calculated: the PARF rebate is the ARF paid times the rate for the car's age, up to the cap for when its COE was obtained. Estimates only, not financial advice; check your figures on OneMotoring."
        rows={rows}
      >
        <NumberField
          formatOptions={SGD_FORMAT}
          fullWidth
          maxValue={1_000_000}
          minValue={0}
          onBlur={() =>
            posthog.capture("parf_calculator_used", {
              bracket: bracket.label,
              field: "arf",
            })
          }
          onChange={(value) => setArf(Number.isFinite(value) ? value : 0)}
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
            posthog.capture("parf_calculator_used", {
              bracket: bracket.label,
              field: "schedule",
            });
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
          onChange={(key) => {
            if (key) selectBracket(String(key));
          }}
          value={bracketKey}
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
      </CalculatorPanel>

      <Hairline />
      <ParfComparison arf={arf} bracket={bracket} result={result} />
      <Hairline />
      <ParfSchedule
        arf={arf}
        bracketKey={bracketKey}
        onSelect={selectBracket}
        schedule={schedule}
      />
      <Hairline />
      <DeregistrationValue bracketLabel={bracket.label} parfRebate={rebate} />
    </>
  );
}
