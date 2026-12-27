import { coe, pqp } from "@motormetrics/database/schema";
import type { COE, PQP } from "@motormetrics/types";
import { LTA_DATAMALL_BASE_URL } from "@web/config/workflow";
import { type UpdaterResult, update } from "@web/lib/updater";
import { fetchAndExtractZip } from "@web/lib/updater/services/download-file";
import { parseCount } from "@web/lib/updater/services/process-csv";

const COE_URL = `${LTA_DATAMALL_BASE_URL}/COE Bidding Results.zip`;

/** Unlike a count, a blank here is a fault: it would import as a $0 premium. */
const parseFigure = (value: string): number => {
  if (!/\d/.test(value)) {
    throw new Error(`Expected a figure, got "${value}"`);
  }
  return parseCount(value);
};

/**
 * Extracts one CSV from the COE ZIP, which holds both results and PQP. Each
 * runs in its own workflow step, and steps do not share a disk, so each
 * downloads the ZIP itself.
 */
async function extractCsv(filename: string): Promise<string> {
  const extractedFiles = await fetchAndExtractZip(COE_URL);
  const csvPath = extractedFiles.get(filename);
  if (!csvPath) {
    throw new Error(
      `Expected ${filename} in ZIP. Found: ${[...extractedFiles.keys()].join(", ")}`,
    );
  }
  return csvPath;
}

export async function updateCoe(): Promise<UpdaterResult> {
  return update<COE>({
    table: coe,
    period: "month",
    filePath: await extractCsv("M11-coe_results.csv"),
    csvTransformOptions: {
      columnMapping: {
        bidding_no: "biddingNo",
        vehicle_class: "vehicleClass",
        bids_success: "bidsSuccess",
        bids_received: "bidsReceived",
      },
      fields: {
        quota: parseFigure,
        bidsSuccess: parseFigure,
        bidsReceived: parseFigure,
        premium: parseFigure,
      },
    },
  });
}

export async function updatePqp(): Promise<UpdaterResult> {
  return update<PQP>({
    table: pqp,
    period: "month",
    filePath: await extractCsv("M11-coe_results_pqp.csv"),
    csvTransformOptions: {
      columnMapping: {
        vehicle_class: "vehicleClass",
      },
      fields: {
        pqp: parseFigure,
      },
    },
  });
}
