import { createHash } from "node:crypto";
import { db } from "@motormetrics/database/client";
import {
  extractZip,
  fetchZipBuffer,
} from "@web/lib/updater/services/download-file";
import {
  type CSVTransformOptions,
  processCsv,
} from "@web/lib/updater/services/process-csv";
import { getColumns, getTableName, inArray, sql } from "drizzle-orm";
import type { PgColumn, PgTable } from "drizzle-orm/pg-core";

type UpdaterSource =
  | { url: string; filePath?: never }
  | { filePath: string; url?: never };

export type UpdaterConfig<T> = UpdaterSource & {
  table: PgTable;
  /**
   * The table's date column. Set it when every file is LTA's full history: the
   * table then follows the file, including corrected and withdrawn rows.
   * Without it, `update` only adds rows that are not in the table yet.
   */
  period?: "month" | "year";
  csvTransformOptions?: CSVTransformOptions<T>;
};

export interface UpdaterResult {
  table: string;
  /** Rows added plus rows removed. A corrected row counts as one of each. */
  recordsProcessed: number;
  /** The months or years that changed, for tables with a `period`. */
  periods: string[];
  message: string;
  timestamp: string;
}

type Row = Record<string, unknown>;

interface Changes {
  added: number;
  removed: number;
  periods: string[];
}

// Neon's HTTP endpoint rejects statements with more than 32,767 bound
// parameters (a signed 16-bit count). Leave headroom below that.
const MAX_BOUND_PARAMETERS = 30_000;

// A file that goes past either limit is treated as broken or out of date. LTA's
// real corrections are far smaller: the one in August 2026 touched 2 rows.
const MAX_REMOVED_ROWS = 50;
// Corrections replace rows, so the table should barely shrink. A COE exercise is
// 5 rows, so this also stops a copy of the file from before the latest one.
const MAX_NET_LOSS = 4;

const PERIOD_FORMATS = { month: /^\d{4}-(0[1-9]|1[0-2])$/, year: /^\d{4}$/ };

export async function update<T>(
  config: UpdaterConfig<T>,
): Promise<UpdaterResult> {
  const { table, period, csvTransformOptions } = config;
  const tableName = getTableName(table);
  const filePath = config.filePath ?? (await downloadCsv(config.url));

  const rows = (await processCsv<T>(filePath, csvTransformOptions)) as Row[];
  assertComplete(table, rows);

  const { added, removed, periods } = period
    ? await followFile(table, period, rows)
    : await addMissing(table, rows);

  const message = `${added} row(s) added, ${removed} removed`;
  console.log(`[UPDATER] ${tableName}: ${message}`, periods);

  return {
    table: tableName,
    recordsProcessed: added + removed,
    periods,
    message,
    timestamp: new Date().toISOString(),
  };
}

async function downloadCsv(url: string): Promise<string> {
  const [firstFile] = extractZip(await fetchZipBuffer(url)).values();
  if (!firstFile) {
    throw new Error(`No files found in ZIP at ${url}`);
  }
  return firstFile;
}

/** Every column the file must fill: all of them except the generated `id`. */
function getFileColumns(table: PgTable): Record<string, PgColumn> {
  const { id: _id, ...columns } = getColumns(table) as Record<string, PgColumn>;
  return columns;
}

/** Stops on a renamed header or a cut-off row, which would import as blanks. */
function assertComplete(table: PgTable, rows: Row[]): void {
  if (rows.length === 0) {
    throw new Error(`No rows in the file for ${getTableName(table)}`);
  }

  const missing = Object.keys(getFileColumns(table)).filter((name) =>
    rows.some((row) => row[name] === undefined),
  );
  if (missing.length > 0) {
    throw new Error(
      `The file for ${getTableName(table)} has rows without: ${missing.join(", ")}`,
    );
  }
}

function toInserts(table: PgTable, rows: Row[]) {
  const batchSize = Math.floor(
    MAX_BOUND_PARAMETERS / Object.keys(getColumns(table)).length,
  );
  const inserts = [];
  for (let index = 0; index < rows.length; index += batchSize) {
    inserts.push(db.insert(table).values(rows.slice(index, index + batchSize)));
  }
  return inserts;
}

async function addMissing(table: PgTable, rows: Row[]): Promise<Changes> {
  let added = 0;
  for (const insert of toInserts(table, rows)) {
    const { rowCount } = await insert.onConflictDoNothing();
    added += rowCount;
  }
  return { added, removed: 0, periods: [] };
}

/**
 * Makes the table match the file, for every period the file contains.
 *
 * Postgres returns one digest per period, so an unchanged file costs a single
 * small query. Rows are read only for the periods whose digests differ, and
 * compared whole: a corrected figure is the old row out and the new row in. If
 * the change passes the limits, those periods are replaced with the file's rows.
 * Periods missing from the file are left alone.
 */
async function followFile(
  table: PgTable,
  period: "month" | "year",
  rows: Row[],
): Promise<Changes> {
  const tableName = getTableName(table);
  const columns = getFileColumns(table);
  const toText = (row: Row) =>
    Object.keys(columns)
      .map((name) => row[name] ?? "")
      .join("|");

  // Drizzle has no helpers for concat_ws(), md5() or an ordered string_agg().
  // Must build the same text as `toText`; "C" orders by bytes, as sort() does.
  const rowText = sql`concat_ws('|', ${sql.join(
    Object.values(columns).map((column) => sql`coalesce(${column}::text, '')`),
    sql`, `,
  )})`;
  const periodDigest = sql<string>`md5(string_agg(${rowText}, ',' order by ${rowText} collate "C"))`;
  const stored = await db
    .select({
      period: sql<string>`${columns[period]}`,
      digest: periodDigest,
    })
    .from(table)
    .groupBy(columns[period]);

  // Keyed by text, so a line LTA repeats counts once.
  const uniqueRows = new Map(rows.map((row) => [toText(row), row])).values();
  const fileRows = Map.groupBy(uniqueRows, (row) => String(row[period]));
  const oddPeriod = [...fileRows.keys()].find(
    (name) => !PERIOD_FORMATS[period].test(name),
  );
  if (oddPeriod !== undefined) {
    throw new Error(
      `The file for ${tableName} has "${oddPeriod}" as a ${period}`,
    );
  }

  const latest = (values: Iterable<string>) => [...values].sort().at(-1) ?? "";
  const latestInFile = latest(fileRows.keys());
  const latestStored = latest(stored.map((entry) => entry.period));
  if (latestInFile < latestStored) {
    throw new Error(
      `The file for ${tableName} ends at ${latestInFile}, before the table's ${latestStored}`,
    );
  }

  const storedDigests = new Map(
    stored.map((entry) => [entry.period, entry.digest]),
  );
  const periods = [...fileRows]
    .filter(([name, periodRows]) => {
      const text = periodRows.map(toText).sort().join(",");
      const digest = createHash("md5").update(text).digest("hex");
      return digest !== storedDigests.get(name);
    })
    .map(([name]) => name)
    .sort();
  if (periods.length === 0) {
    return { added: 0, removed: 0, periods };
  }

  const current = (await db
    .select()
    .from(table)
    .where(inArray(columns[period], periods))) as Row[];
  const changedRows = periods.flatMap((name) => fileRows.get(name) ?? []);
  const currentTexts = new Set(current.map(toText));
  const fileTexts = new Set(changedRows.map(toText));
  const added = changedRows.filter((row) => !currentTexts.has(toText(row)));
  const removed = current.filter((row) => !fileTexts.has(toText(row)));

  if (
    removed.length > MAX_REMOVED_ROWS ||
    removed.length - added.length > MAX_NET_LOSS
  ) {
    throw new Error(
      `The file for ${tableName} would remove ${removed.length} rows and add ${added.length}, which is more than a correction`,
    );
  }
  if (added.length === 0 && removed.length === 0) {
    return { added: 0, removed: 0, periods: [] };
  }

  // Everything above was decided from rows read before the lock. If another
  // import has written since, casting this text to a number fails the batch,
  // and the step retries with a fresh file. HTTP batches cannot branch in code.
  const digestBefore = createHash("md5")
    .update(
      stored
        .map((entry) => entry.digest)
        .sort()
        .join(","),
    )
    .digest("hex");
  const digestNow = sql`(select md5(coalesce(string_agg(digest, ',' order by digest collate "C"), '')) from (select ${periodDigest} as digest from ${table} group by ${columns[period]}) as periods)`;
  const assertUnchanged = sql`select case when ${digestNow} <> ${digestBefore} then (${digestNow} || ': another import changed the table')::int end`;

  // One batch is one transaction, so a failure cannot leave a month half
  // corrected. The lock lets pages keep reading but makes other imports wait.
  await db.batch([
    db.execute(sql`lock table ${table} in share row exclusive mode`),
    db.execute(assertUnchanged),
    db.delete(table).where(inArray(columns[period], periods)),
    ...toInserts(table, changedRows),
  ]);

  return { added: added.length, removed: removed.length, periods };
}
