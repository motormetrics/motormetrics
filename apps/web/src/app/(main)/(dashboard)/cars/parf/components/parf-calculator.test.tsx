import { PARFCalculator } from "@web/app/(main)/(dashboard)/cars/parf/components/parf-calculator";
import { render } from "vitest-browser-react";

vi.mock("posthog-js", () => ({
  default: { capture: vi.fn() },
}));

describe("PARFCalculator", () => {
  it("should show the estimated rebate for the default ARF and age", async () => {
    const screen = await render(<PARFCalculator />);

    // $80,000 at 75%, exactly the $60,000 cap.
    await expect
      .element(screen.getByText("$60,000", { exact: true }).first())
      .toBeVisible();
    await expect
      .element(screen.getByText(/Estimates only, not financial advice/))
      .toBeVisible();
  });

  it("should follow the schedule for when the COE was obtained", async () => {
    const screen = await render(<PARFCalculator />);

    await screen.getByRole("button", { name: /COE obtained/ }).click();
    await screen
      .getByRole("option", { name: "From 2nd Feb 2026 exercise" })
      .click();

    // $80,000 at 30%, plus the $50,000 COE rebate below.
    await expect
      .element(screen.getByText("$74,000", { exact: true }))
      .toBeVisible();
  });

  it("should use the age of a schedule row once it is selected", async () => {
    const screen = await render(<PARFCalculator />);

    await screen.getByRole("button", { name: "Use Over 10 years" }).click();

    await expect
      .element(screen.getByRole("button", { name: "Use Over 10 years" }))
      .toHaveAttribute("aria-pressed", "true");
    await expect
      .element(
        screen.getByText(
          "No PARF rebate is given for vehicles over 10 years old.",
        ),
      )
      .toBeVisible();
  });

  it("should spread a 5-year renewal over 60 months, without PARF", async () => {
    const screen = await render(<PARFCalculator />);

    // First COE: $100,000 x 60 / 120, plus the $60,000 PARF rebate.
    await expect
      .element(screen.getByText("$110,000", { exact: true }))
      .toBeVisible();

    await screen.getByText("Renewed 10 years").click();
    await expect
      .element(
        screen.getByText(
          "PARF rebate of $0 plus a COE rebate of $50,000 for 60 of 120 months unused.",
        ),
      )
      .toBeVisible();

    await screen.getByText("Renewed 5 years").click();
    await expect
      .element(
        screen.getByText(
          "PARF rebate of $0 plus a COE rebate of $100,000 for 60 of 60 months unused.",
        ),
      )
      .toBeVisible();
  });
});
