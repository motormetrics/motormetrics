import { createHash } from "node:crypto";
import { db } from "@motormetrics/database/client";
import { type UpdaterConfig, update } from "@web/lib/updater";
import {
  extractZip,
  fetchZipBuffer,
} from "@web/lib/updater/services/download-file";
import { processCsv } from "@web/lib/updater/services/process-csv";
import { integer, snakeCase, text, uuid } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@web/lib/updater/services/download-file");
vi.mock("@web/lib/updater/services/process-csv");
vi.mock("@motormetrics/database/client", () => ({
  db: {
    batch: vi.fn(),
    delete: vi.fn(),
    execute: vi.fn(),
    insert: vi.fn(),
    select: vi.fn(),
  },
}));

const registrations = snakeCase.table("registrations", {
  id: uuid().defaultRandom().primaryKey(),
  month: text().notNull(),
  fuelType: text(),
  number: integer().default(0),
});

interface Registration {
  month: string;
  fuelType: string | null;
  number: number;
}

const row = (
  month: string,
  fuelType: string | null,
  number: number,
): Registration => ({ month, fuelType, number });

const stored = (id: string, registration: Registration) => ({
  id,
  ...registration,
});

const config: UpdaterConfig<Registration> = {
  table: registrations,
  url: "https://example.com/data.zip",
};
const monthlyConfig: UpdaterConfig<Registration> = {
  ...config,
  period: "month",
};

const onConflictDoNothing = vi.fn();

/** Answers the updater's two reads: a digest per month, then changed rows. */
function mockTable(rows: Registration[], changedRows = rows) {
  const digests = [...Map.groupBy(rows, ({ month }) => month)].map(
    ([period, periodRows]) => ({
      period,
      digest: createHash("md5")
        .update(
          periodRows
            .map(
              (registration) =>
                `${registration.month}|${registration.fuelType ?? ""}|${registration.number}`,
            )
            .sort()
            .join(","),
        )
        .digest("hex"),
    }),
  );
  vi.mocked(db.select)
    .mockReturnValueOnce({
      from: () => ({ groupBy: async () => digests }),
    } as never)
    .mockReturnValueOnce({
      from: () => ({ where: async () => changedRows }),
    } as never);
}

const insertedRows = () =>
  vi
    .mocked(db.insert)
    .mock.results.flatMap(({ value }) => value.values.mock.calls[0][0]);

describe("update", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.spyOn(console, "log").mockImplementation(() => {});

    vi.mocked(fetchZipBuffer).mockResolvedValue(Buffer.from("zip-bytes"));
    vi.mocked(extractZip).mockReturnValue(
      new Map([["data.csv", "/tmp/data.csv"]]),
    );
    vi.mocked(db.insert).mockImplementation(
      () =>
        ({ values: vi.fn().mockReturnValue({ onConflictDoNothing }) }) as never,
    );
    vi.mocked(db.execute)
      .mockReturnValueOnce("lock" as never)
      .mockReturnValueOnce("check" as never);
    vi.mocked(db.delete).mockReturnValue({
      where: vi.fn().mockReturnValue("delete"),
    } as never);
  });

  describe("reading the file", () => {
    it("should download and extract the ZIP", async () => {
      vi.mocked(processCsv).mockResolvedValue([row("2024-01", "Petrol", 1)]);
      onConflictDoNothing.mockResolvedValue({ rowCount: 1 });

      await update(config);

      expect(fetchZipBuffer).toHaveBeenCalledWith(
        "https://example.com/data.zip",
      );
      expect(processCsv).toHaveBeenCalledWith("/tmp/data.csv", undefined);
    });

    it("should skip the download when given a file path", async () => {
      vi.mocked(processCsv).mockResolvedValue([row("2024-01", "Petrol", 1)]);
      onConflictDoNothing.mockResolvedValue({ rowCount: 1 });

      await update({ table: registrations, filePath: "/tmp/given.csv" });

      expect(fetchZipBuffer).not.toHaveBeenCalled();
      expect(processCsv).toHaveBeenCalledWith("/tmp/given.csv", undefined);
    });

    it("should throw when the ZIP contains no files", async () => {
      vi.mocked(extractZip).mockReturnValue(new Map());

      await expect(update(config)).rejects.toThrow("No files found in ZIP");
    });

    it("should throw when the file has no rows", async () => {
      vi.mocked(processCsv).mockResolvedValue([]);

      await expect(update(monthlyConfig)).rejects.toThrow(
        "No rows in the file",
      );
      expect(db.select).not.toHaveBeenCalled();
    });

    it("should refuse a row that is cut short", async () => {
      vi.mocked(processCsv).mockResolvedValue([
        row("2024-01", "Petrol", 1),
        { month: "2024-01", fuelType: "Diesel" },
      ]);

      await expect(update(monthlyConfig)).rejects.toThrow(
        "has rows without: number",
      );
    });

    it("should name a column the file no longer has", async () => {
      vi.mocked(processCsv).mockResolvedValue([
        { month: "2024-01", fuel: "Petrol", number: 1 },
      ]);

      await expect(update(monthlyConfig)).rejects.toThrow(
        "The file for registrations has rows without: fuelType",
      );
      expect(db.select).not.toHaveBeenCalled();
    });
  });

  describe("without a period", () => {
    it("should only add rows that are missing", async () => {
      vi.mocked(processCsv).mockResolvedValue([
        row("2024-01", "Petrol", 1),
        row("2024-01", "Electric", 2),
      ]);
      onConflictDoNothing.mockResolvedValue({ rowCount: 1 });

      const result = await update(config);

      expect(result).toEqual({
        table: "registrations",
        recordsProcessed: 1,
        periods: [],
        message: "1 row(s) added, 0 removed",
        timestamp: expect.any(String),
      });
      expect(db.select).not.toHaveBeenCalled();
      expect(db.delete).not.toHaveBeenCalled();
    });

    it("should split inserts to stay under Neon's parameter limit", async () => {
      // 4 columns -> 30,000 / 4 = 7,500 rows per statement
      vi.mocked(processCsv).mockResolvedValue(
        Array.from({ length: 15_001 }, (_, index) =>
          row("2024-01", `Fuel ${index}`, 1),
        ),
      );
      onConflictDoNothing.mockResolvedValue({ rowCount: 1 });

      await update(config);

      expect(db.insert).toHaveBeenCalledTimes(3);
    });
  });

  describe("with a period", () => {
    const january = [row("2024-01", "Petrol", 10), row("2024-01", null, 5)];
    const february = [row("2024-02", "Petrol", 20)];

    it("should write nothing when the table matches the file", async () => {
      mockTable([...january, ...february]);
      // A different order and a blank for the null are still a match.
      vi.mocked(processCsv).mockResolvedValue([
        ...february,
        row("2024-01", "", 5),
        row("2024-01", "Petrol", 10),
      ]);

      const result = await update(monthlyConfig);

      expect(result).toMatchObject({ recordsProcessed: 0, periods: [] });
      expect(db.select).toHaveBeenCalledOnce();
      expect(db.batch).not.toHaveBeenCalled();
    });

    it("should add a new month", async () => {
      mockTable(january, []);
      vi.mocked(processCsv).mockResolvedValue([...january, ...february]);

      const result = await update(monthlyConfig);

      expect(result).toMatchObject({
        recordsProcessed: 1,
        periods: ["2024-02"],
      });
      expect(insertedRows()).toEqual(february);
      expect(db.batch).toHaveBeenCalledOnce();
    });

    it("should lock and re-check the table before replacing a month", async () => {
      mockTable([
        stored("old-id", row("2024-01", "Petrol", 9)),
        stored("kept-id", row("2024-01", null, 5)),
      ]);
      vi.mocked(processCsv).mockResolvedValue(january);

      const result = await update(monthlyConfig);

      expect(result).toMatchObject({
        recordsProcessed: 2,
        periods: ["2024-01"],
        message: "1 row(s) added, 1 removed",
      });
      expect(insertedRows()).toEqual(january);
      const [statements] = vi.mocked(db.batch).mock.calls[0];
      expect(statements).toHaveLength(4);
      expect(statements.slice(0, 3)).toEqual(["lock", "check", "delete"]);
    });

    it("should remove a row LTA has withdrawn", async () => {
      mockTable([...january, row("2024-01", "Disel", 5)]);
      vi.mocked(processCsv).mockResolvedValue(january);

      const result = await update(monthlyConfig);

      expect(result).toMatchObject({
        recordsProcessed: 1,
        periods: ["2024-01"],
      });
      expect(insertedRows()).toEqual(january);
    });

    it("should leave months the file does not contain alone", async () => {
      mockTable([...january, ...february]);
      vi.mocked(processCsv).mockResolvedValue(february);

      const result = await update(monthlyConfig);

      expect(result.recordsProcessed).toBe(0);
      expect(db.batch).not.toHaveBeenCalled();
    });

    it("should refuse a file older than the table", async () => {
      mockTable([...january, ...february]);
      vi.mocked(processCsv).mockResolvedValue(january);

      await expect(update(monthlyConfig)).rejects.toThrow(
        "ends at 2024-01, before the table's 2024-02",
      );
      expect(db.batch).not.toHaveBeenCalled();
    });

    it("should refuse a file that would rewrite the table", async () => {
      const rows = Array.from({ length: 51 }, (_, index) =>
        row("2024-01", `Fuel ${index}`, 1),
      );
      mockTable(rows);
      vi.mocked(processCsv).mockResolvedValue(
        rows.map((registration) => ({ ...registration, number: 2 })),
      );

      await expect(update(monthlyConfig)).rejects.toThrow(
        "would remove 51 rows and add 51",
      );
      expect(db.batch).not.toHaveBeenCalled();
    });

    it("should refuse a file that has lost several rows", async () => {
      const rows = Array.from({ length: 10 }, (_, index) =>
        row("2024-01", `Fuel ${index}`, 1),
      );
      mockTable(rows);
      vi.mocked(processCsv).mockResolvedValue(rows.slice(0, 5));

      await expect(update(monthlyConfig)).rejects.toThrow(
        "would remove 5 rows and add 0",
      );
      expect(db.batch).not.toHaveBeenCalled();
    });

    it("should count a repeated line once", async () => {
      mockTable(january);
      vi.mocked(processCsv).mockResolvedValue([...january, january[0]]);

      const result = await update(monthlyConfig);

      expect(result.recordsProcessed).toBe(0);
      expect(db.batch).not.toHaveBeenCalled();
    });

    it("should refuse an unexpected date format", async () => {
      mockTable(january);
      vi.mocked(processCsv).mockResolvedValue([row("2024/02", "Petrol", 1)]);

      await expect(update(monthlyConfig)).rejects.toThrow(
        'has "2024/02" as a month',
      );
    });

    it.each([
      "2026-13",
      "2026-00",
    ])("should refuse %s as a month", async (month) => {
      mockTable(january);
      vi.mocked(processCsv).mockResolvedValue([row(month, "Petrol", 1)]);

      await expect(update(monthlyConfig)).rejects.toThrow("as a month");
      expect(db.batch).not.toHaveBeenCalled();
    });

    it("should pass on a failed write", async () => {
      mockTable(january, []);
      vi.mocked(processCsv).mockResolvedValue([...january, ...february]);
      vi.mocked(db.batch).mockRejectedValue(new Error("duplicate key"));

      await expect(update(monthlyConfig)).rejects.toThrow("duplicate key");
    });
  });
});
