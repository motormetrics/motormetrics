import { redis } from "@motormetrics/utils/redis";
import { LAST_UPDATED_CARS_KEY } from "@web/config/workflow";
import { getCarsMonthlyRevalidationTags } from "@web/lib/cache-tags";
import type { UpdaterResult } from "@web/lib/updater";
import { updateCars } from "@web/workflows/cars/steps/process-data";
import { emitEvent } from "@web/workflows/shared";
import { revalidateTag } from "next/cache";

interface CarsWorkflowResult {
  message: string;
}

/**
 * Cars data workflow using Vercel WDK.
 * Processes car registration data and revalidates cache.
 */
export async function carsWorkflow(): Promise<CarsWorkflowResult> {
  "use workflow";

  await emitEvent({ type: "step:start", step: "processCarsData" });
  const result = await processCarsData();
  await emitEvent({
    type: "data:processed",
    step: "processCarsData",
    data: { recordsProcessed: result.recordsProcessed },
  });

  if (result.recordsProcessed === 0) {
    return { message: "No car records processed." };
  }

  await emitEvent({ type: "step:start", step: "revalidateCarsCache" });
  await revalidateCarsCache(result.periods);
  await emitEvent({
    type: "cache:revalidated",
    step: "revalidateCarsCache",
    data: { months: result.periods },
  });

  return {
    message: "[CARS] Data processed and cache revalidated successfully",
  };
}

async function processCarsData(): Promise<UpdaterResult> {
  "use step";

  const result = await updateCars();

  if (result.recordsProcessed > 0) {
    await redis.set(LAST_UPDATED_CARS_KEY, Date.now());
  }

  return result;
}

async function revalidateCarsCache(months: string[]): Promise<void> {
  "use step";

  const tags = new Set(months.flatMap(getCarsMonthlyRevalidationTags));
  for (const tag of tags) {
    revalidateTag(tag, "max");
  }
}
