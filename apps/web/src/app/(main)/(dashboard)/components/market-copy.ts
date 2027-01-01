import { biddingOrdinal } from "@web/app/(main)/(dashboard)/coe/components/coe-exercise-utils";
import {
  formatMonthLabel,
  formatMonthName,
} from "@web/utils/dates/format-month";

/**
 * The homepage's computed copy: signed changes, exercise names and the fuel
 * type chart's text equivalent. Pure functions of plain numbers and `YYYY-MM`
 * strings, so they can be tested without a database and never read the clock.
 */

const formatCount = (value: number) => value.toLocaleString("en-SG");

/** "+5.3%", "−0.4%": a true minus, never colour, carries the direction. */
export function signed(value: number, unit = "%", digits = 1): string {
  const sign = value < 0 ? "−" : "+";
  return `${sign}${Math.abs(value).toFixed(digits)}${unit}`;
}

/** "first bidding, November 2026". */
export const exerciseName = (exercise: { biddingNo: number; month: string }) =>
  `${biddingOrdinal(exercise.biddingNo)} bidding, ${formatMonthLabel(exercise.month)}`;

/**
 * The fuel type chart as a sentence, its accessible name, e.g. "Electric cars
 * were 59.6% of October's 4,202 registrations, down from 65.1% in September;
 * petrol-only cars were 5.3%."
 */
export function fuelCaption({
  electric,
  month,
  petrol,
  previous,
  total,
}: {
  /** Electric share of `month`, in percent. */
  electric: number;
  month: string;
  /** Petrol-only share of `month`, in percent. */
  petrol: number;
  previous?: { electric: number; month: string };
  total: number;
}): string {
  let sentence = `Electric cars were ${electric.toFixed(1)}% of ${formatMonthName(month)}'s ${formatCount(total)} registrations`;
  if (previous && previous.electric.toFixed(1) !== electric.toFixed(1)) {
    sentence += `, ${electric > previous.electric ? "up" : "down"} from ${previous.electric.toFixed(1)}% in ${formatMonthName(previous.month)}`;
  }
  return `${sentence}; petrol-only cars were ${petrol.toFixed(1)}%.`;
}
