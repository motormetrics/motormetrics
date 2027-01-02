import { PARFCalculator } from "@web/app/(main)/(dashboard)/cars/parf/components/parf-calculator";
import { render } from "vitest-browser-react";

vi.mock("posthog-js", () => ({
  default: { capture: vi.fn() },
}));

describe("PARFCalculator", () => {
  it("should add the PARF and COE rebates for the default car", async () => {
    const screen = await render(<PARFCalculator />);

    // $80,000 at 75%, exactly the $60,000 cap, plus $100,000 x 60 / 120.
    await expect
      .element(screen.getByText("$110,000", { exact: true }))
      .toBeVisible();
    await expect
      .element(screen.getByText("75% of ARF, up to $60,000"))
      .toBeVisible();
    await expect
      .element(screen.getByText("60 of 120 months unused"))
      .toBeVisible();
  });

  it("should follow the schedule for when the COE was obtained", async () => {
    const screen = await render(<PARFCalculator />);

    await screen.getByRole("button", { name: /COE obtained/ }).click();
    await screen
      .getByRole("option", { name: "From 2nd Feb 2026 exercise" })
      .click();

    // $80,000 at 30%, plus the $50,000 COE rebate.
    await expect
      .element(screen.getByText("$74,000", { exact: true }))
      .toBeVisible();
  });

  it("should pay no PARF rebate over 10 years", async () => {
    const screen = await render(<PARFCalculator />);

    await screen.getByRole("button", { name: /Age at deregistration/ }).click();
    await screen.getByRole("option", { name: "Over 10 years" }).click();

    await expect
      .element(screen.getByText("None over 10 years old"))
      .toBeVisible();
  });

  it("should spread a 5-year renewal over 60 months, without PARF", async () => {
    const screen = await render(<PARFCalculator />);

    await screen.getByText("Renewed 5 years").click();

    await expect
      .element(screen.getByText("60 of 60 months unused"))
      .toBeVisible();
    await expect
      .element(screen.getByText("None over 10 years old"))
      .toBeVisible();
    await expect
      .element(screen.getByText("$100,000", { exact: true }).first())
      .toBeVisible();
    await expect
      .element(screen.getByRole("button", { name: /Age at deregistration/ }))
      .toBeDisabled();
  });
});
