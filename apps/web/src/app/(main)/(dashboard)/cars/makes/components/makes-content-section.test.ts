import { MakesDirectory } from "@web/app/(main)/(dashboard)/cars/makes/components/makes-content-section";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@web/queries/cars/filter-options", () => ({
  getDistinctMakes: vi
    .fn()
    .mockResolvedValue([
      { make: "BMW" },
      { make: "FIAT" },
      { make: "MERCEDES BENZ" },
    ]),
}));

// The sections beside the directory read the database.
vi.mock(
  "@web/app/(main)/(dashboard)/cars/makes/components/concentration-card",
  () => ({ ConcentrationCard: () => null }),
);
vi.mock(
  "@web/app/(main)/(dashboard)/cars/makes/components/makes-index",
  () => ({ MakesIndex: () => null }),
);

describe("MakesDirectory", () => {
  it("should serve a link to every make while the list is closed", async () => {
    const html = renderToStaticMarkup(await MakesDirectory());

    expect(html).toContain('aria-expanded="false"');
    expect(
      [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map(([, href]) => href),
    ).toEqual([
      "/cars/makes/bmw",
      "/cars/makes/fiat",
      "/cars/makes/mercedes-benz",
    ]);
  });
});
