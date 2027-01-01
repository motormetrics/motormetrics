import { formatCurrency } from "@motormetrics/utils/format-currency";

/** "+1.2%", with a true minus for a fall. */
export const formatSignedPercent = (ratio: number): string =>
  `${ratio < 0 ? "−" : "+"}${Math.abs(ratio * 100).toFixed(1)}%`;

/** "+$1,500", with a true minus for a fall. */
export const formatSignedCurrency = (amount: number): string =>
  `${amount < 0 ? "−" : "+"}${formatCurrency(Math.abs(amount))}`;

/**
 * Where the latest value sits in its window, for the range hero: "Highest in
 * 24 exercises", "Lowest in 12 months" or "4.2% below the high".
 */
export function rangePosition(
  low: number,
  high: number,
  latest: number,
  span: string,
): string {
  if (latest >= high) {
    return `Highest in ${span}`;
  }
  if (latest <= low) {
    return `Lowest in ${span}`;
  }
  return `${(((high - latest) / high) * 100).toFixed(1)}% below the high`;
}
