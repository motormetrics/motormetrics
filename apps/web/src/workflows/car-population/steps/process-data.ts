import { carPopulation } from "@motormetrics/database/schema";
import type { CarPopulation } from "@motormetrics/types";
import { update } from "@web/lib/updater";
import { parseCount } from "@web/lib/updater/services/process-csv";

const CAR_POPULATION_URL =
  "https://datamall.lta.gov.sg/content/dam/datamall/datasets/Facts_Figures/Vehicle Population/Annual Car Population by Make.zip";

export const updateCarPopulation = () =>
  update<CarPopulation>({
    table: carPopulation,
    period: "year",
    url: CAR_POPULATION_URL,
    csvTransformOptions: {
      columnMapping: {
        fuel_type: "fuelType",
      },
      fields: {
        number: parseCount,
      },
    },
  });
