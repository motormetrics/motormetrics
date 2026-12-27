import { vehiclePopulation } from "@motormetrics/database/schema";
import type { VehiclePopulation } from "@motormetrics/types";
import { update } from "@web/lib/updater";
import { parseCount } from "@web/lib/updater/services/process-csv";

const VEHICLE_POPULATION_URL =
  "https://datamall.lta.gov.sg/content/dam/datamall/datasets/Facts_Figures/Vehicle Population/Annual Motor Vehicle Population by Type of Fuel Used.zip";

export const updateVehiclePopulation = () =>
  update<VehiclePopulation>({
    table: vehiclePopulation,
    period: "year",
    url: VEHICLE_POPULATION_URL,
    csvTransformOptions: {
      columnMapping: {
        type: "category",
        engine: "fuelType",
      },
      fields: {
        number: parseCount,
      },
    },
  });
