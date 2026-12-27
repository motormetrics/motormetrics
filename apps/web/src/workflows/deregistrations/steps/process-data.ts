import { deregistrations } from "@motormetrics/database/schema";
import type { Deregistration } from "@motormetrics/types";
import { LTA_DATAMALL_BASE_URL } from "@web/config/workflow";
import { update } from "@web/lib/updater";
import { parseCount } from "@web/lib/updater/services/process-csv";

export const updateDeregistration = () => {
  const filename =
    "Monthly De-Registered Motor Vehicles under Vehicle Quota System (VQS).zip";
  const url = `${LTA_DATAMALL_BASE_URL}/${filename}`;

  return update<Deregistration>({
    table: deregistrations,
    period: "month",
    url,
    csvTransformOptions: {
      fields: {
        number: parseCount,
      },
    },
  });
};
