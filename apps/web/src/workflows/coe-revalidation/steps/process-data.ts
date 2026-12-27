import { coeRevalidation } from "@motormetrics/database/schema";
import type { CoeRevalidation } from "@motormetrics/types";
import { LTA_DATAMALL_BASE_URL } from "@web/config/workflow";
import { update } from "@web/lib/updater";
import { parseCount } from "@web/lib/updater/services/process-csv";

export const updateCoeRevalidation = () => {
  const filename = "Monthly Revalidation of COE of Existing Vehicles.zip";
  const url = `${LTA_DATAMALL_BASE_URL}/${filename}`;

  return update<CoeRevalidation>({
    table: coeRevalidation,
    period: "month",
    url,
    csvTransformOptions: {
      fields: {
        number: parseCount,
      },
    },
  });
};
