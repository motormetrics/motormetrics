import { RegistrationRace } from "@web/app/(main)/(dashboard)/cars/makes/components/registration-race";
import { expect, it } from "vitest";
import { render } from "vitest-browser-react";

it("opens at the latest month, replays and jumps to a pass", async () => {
  const frames = [
    {
      month: "2025-05",
      leaders: [{ make: "Toyota", rank: 1, count: 8000 }],
      passes: [],
    },
    {
      month: "2025-06",
      leaders: [
        { make: "BYD", rank: 1, count: 8271 },
        { make: "Toyota", rank: 2, count: 8172 },
      ],
      passes: [{ make: "BYD", passed: "Toyota", gap: 99 }],
    },
  ];
  const screen = await render(
    <RegistrationRace badges={{ BYD: null, Toyota: null }} frames={frames} />,
  );
  const slider = screen.getByRole("slider");
  await expect.element(slider).toHaveAttribute("aria-valuetext", "Jun 2025");
  await screen.getByRole("button", { name: "Play" }).click();
  await expect.element(slider).toHaveAttribute("aria-valuetext", "May 2025");
  await screen.getByRole("button", { name: "Pause" }).click();
  await screen.getByRole("button", { name: /BYD passes Toyota/ }).click();
  await expect
    .element(screen.getByText("BYD passed Toyota by 99"))
    .toBeVisible();
});
