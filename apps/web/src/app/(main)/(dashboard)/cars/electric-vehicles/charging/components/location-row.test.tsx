import { LocationRow } from "@web/app/(main)/(dashboard)/cars/electric-vehicles/charging/components/location-row";
import { withNuqsTestingAdapter } from "nuqs/adapters/testing";
import posthog from "posthog-js";
import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

vi.mock("posthog-js", () => ({
  default: { capture: vi.fn() },
}));

describe("LocationRow", () => {
  it("should record the site's district and operator when selected", async () => {
    const screen = await render(
      <LocationRow
        index={0}
        location={{
          address: "1 Orchard Road",
          connectors: 2,
          dcConnectors: 0,
          locationId: "site-1",
          maxSpeedKw: 22,
          minPricePerKwh: 0.5,
          operator: "SP Mobility",
          postalCode: "238823",
          stationName: "Orchard Car Park",
        }}
        trailing="$0.50"
      />,
      { wrapper: withNuqsTestingAdapter() },
    );

    await screen.getByRole("button").click();

    expect(posthog.capture).toHaveBeenCalledExactlyOnceWith(
      "charging_site_selected",
      {
        district: "orchard-river-valley",
        operator: "SP Mobility",
        source: "list",
      },
    );
  });
});
