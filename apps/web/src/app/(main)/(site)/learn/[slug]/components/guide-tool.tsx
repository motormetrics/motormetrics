import { Card, Typography } from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import { formatCurrency } from "@motormetrics/utils/format-currency";
import type { Guide } from "@web/app/(main)/(site)/learn/lib/guides";
import { getPqpRates } from "@web/queries/coe";
import { formatMonthLabel } from "@web/utils/dates/format-month";
import type { Route } from "next";
import Link from "next/link";

/** Categories A and B are shown together, never one alone. */
const PQP_CAR_CATEGORIES = ["Category A", "Category B"] as const;

/**
 * The prevailing 10-year PQP for the two car categories. Search AI answers
 * explain what PQP is; this month's figure is what they do not carry.
 */
async function PqpFigures() {
  const rates = await getPqpRates();
  const [month] = Object.keys(rates).sort().reverse();
  if (!month) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2">
      <Typography.Paragraph color="muted" size="xs">
        PQP, {formatMonthLabel(month)} · 10-year renewal
      </Typography.Paragraph>
      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        {PQP_CAR_CATEGORIES.map((category) => (
          <div className="flex flex-col" key={category}>
            <dt className="text-muted text-sm">{category}</dt>
            <dd className="font-bold text-2xl text-foreground tabular-nums">
              {formatCurrency(rates[month]?.[category] ?? 0)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/**
 * The page that works the guide's figure out, set under the guide's opening
 * so it is the first thing after the lede rather than a link at the foot.
 */
export function GuideTool({ guide }: { guide: Guide }) {
  const { tool } = guide;
  if (!tool) {
    return null;
  }

  return (
    <Card className="max-w-prose">
      <Card.Content className="flex flex-col gap-4">
        {guide.slug === "pqp" && <PqpFigures />}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <Typography.Paragraph size="sm">{tool.lede}</Typography.Paragraph>
          <Link
            className={buttonVariants({ size: "sm", variant: "primary" })}
            href={tool.href as Route}
          >
            {tool.label}
          </Link>
        </div>
      </Card.Content>
    </Card>
  );
}
