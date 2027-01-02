import { Skeleton } from "@heroui/react";
import {
  loadEvMonth,
  loadShareHistory,
  type SelectionProps,
} from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/ev-report";
import { shareCaption } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/ev-summary";
import {
  type ShareColumn,
  ShareColumns,
} from "@web/app/(main)/(dashboard)/cars/electric-vehicles/components/share-columns";
import { axisTicks } from "@web/app/(main)/(dashboard)/components/overview-series";
import {
  formatChartMonth,
  formatMonthShortLabel,
} from "@web/utils/dates/format-month";
import { Suspense } from "react";

async function Columns({ selection }: SelectionProps) {
  const [data, history] = await Promise.all([
    selection.then(loadEvMonth),
    loadShareHistory(),
  ]);
  if (!data || !history) {
    return null;
  }

  const { months } = history;
  const columns: ShareColumn[] = months.map(({ month, share }, index) => {
    const isSelected = month === data.point.month;
    const opensYear = index === 0 || month.endsWith("-01");
    return {
      key: month,
      label: opensYear ? formatChartMonth(month) : "",
      other: isSelected ? 0 : share,
      selected: isSelected ? share : 0,
      share,
      title: formatMonthShortLabel(month),
      year: opensYear ? month.slice(0, 4) : "",
    };
  });

  return (
    <ShareColumns
      columns={columns}
      label={shareCaption(months) ?? "Electric share of new cars by month"}
      ticks={axisTicks(
        columns.map((column) => column.share),
        { zero: true },
      )}
    />
  );
}

/**
 * The electric share of new cars for every month on record, the selected month
 * darker.
 */
export function AdoptionByMonth({ selection }: SelectionProps) {
  return (
    <Suspense fallback={<Skeleton className="h-72 w-full" />}>
      <Columns selection={selection} />
    </Suspense>
  );
}
