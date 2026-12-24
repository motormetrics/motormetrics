import { ExerciseRows } from "@web/app/(main)/(dashboard)/coe/results/components/exercise-rows";
import { describe, expect, it } from "vitest";
import { render } from "vitest-browser-react";

const exercises = Array.from({ length: 14 }, (_, index) => ({
  biddingNo: (index % 2) + 1,
  month: `2026-${String(Math.floor(index / 2) + 1).padStart(2, "0")}`,
  premiums: [100_000 + index * 1_000, 120_000, 80_000, null, 125_000],
}));

describe("ExerciseRows", () => {
  it("should list the latest exercise first with its change", async () => {
    const screen = await render(<ExerciseRows exercises={exercises} />);
    const rows = screen.container.querySelectorAll("li");

    expect(rows).toHaveLength(12);
    expect(rows[0]?.textContent).toContain("$113,000");
    expect(rows[0]?.textContent).toContain("+0.9%");
    // Category D has no result, so its cell is a dash.
    expect(rows[0]?.textContent).toContain("—");
  });

  it("should show every exercise once expanded", async () => {
    const screen = await render(<ExerciseRows exercises={exercises} />);

    await screen.getByRole("button", { name: "Show all 14 exercises" }).click();

    await expect
      .poll(() => screen.container.querySelectorAll("li").length)
      .toBe(14);
  });
});
