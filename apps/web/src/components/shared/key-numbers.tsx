import { cn } from "@heroui/react";
import type { ReactNode } from "react";

/** One ruled key number: label, figure and an optional note. */
export interface KeyNumber {
  label: ReactNode;
  note?: ReactNode;
  value: ReactNode;
}

/**
 * One cell of the key-number grid.
 */
function KeyNumberItem({ label, note, value }: KeyNumber) {
  return (
    <div className="flex min-w-0 flex-col gap-1 py-4">
      <dt className="font-semibold text-muted text-xs">{label}</dt>
      <dd className="font-semibold text-xl tabular-nums">{value}</dd>
      {note ? (
        <dd className="text-muted text-xs tabular-nums">{note}</dd>
      ) : null}
    </div>
  );
}

/**
 * The ruled grid the key numbers sit in: four across under the head, then
 * `besideHead` across once the head grid puts them in its right half.
 */
function KeyNumberGrid({
  besideHead = 2,
  children,
}: {
  besideHead?: 2 | 4;
  children: ReactNode;
}) {
  return (
    <dl
      className={cn(
        "grid @3xl:grid-cols-4 grid-cols-2 gap-x-6 border-separator border-t",
        besideHead === 2 && "@7xl:grid-cols-2",
      )}
    >
      {children}
    </dl>
  );
}

/** A whole list of key numbers in their ruled grid. */
export function KeyNumberList({
  besideHead,
  items,
}: {
  besideHead?: 2 | 4;
  items: KeyNumber[];
}) {
  return (
    <KeyNumberGrid besideHead={besideHead}>
      {items.map((item, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: labels may be nodes
        <KeyNumberItem key={index} {...item} />
      ))}
    </KeyNumberGrid>
  );
}
