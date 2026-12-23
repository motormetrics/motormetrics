import { getCarsLatestMonth } from "@web/queries/cars/latest-month";
import { queueSelectDistinct, resetDbMocks } from "@web/queries/test-utils";
import { beforeEach, describe, expect, it } from "vitest";

describe("getCarsLatestMonth", () => {
  beforeEach(() => {
    resetDbMocks();
  });

  it("should take the newest month from the months list", async () => {
    queueSelectDistinct([{ month: "2024-03" }, { month: "2024-02" }]);

    await expect(getCarsLatestMonth()).resolves.toBe("2024-03");
  });

  it("should return null when there are no months", async () => {
    queueSelectDistinct([]);

    await expect(getCarsLatestMonth()).resolves.toBeNull();
  });
});
