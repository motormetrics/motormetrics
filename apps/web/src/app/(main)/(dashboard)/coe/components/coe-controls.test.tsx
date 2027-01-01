import {
  CategoryFilter,
  RangeFilter,
} from "@web/app/(main)/(dashboard)/coe/components/coe-controls";
import {
  type OnUrlUpdateFunction,
  withNuqsTestingAdapter,
} from "nuqs/adapters/testing";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

const onUrlUpdate = vi.fn<OnUrlUpdateFunction>();
const capture = vi.hoisted(() => vi.fn());

vi.mock("posthog-js", () => ({ default: { capture } }));

const wrapper = withNuqsTestingAdapter({ onUrlUpdate });

beforeEach(() => {
  onUrlUpdate.mockClear();
  capture.mockClear();
});

describe("CategoryFilter", () => {
  it("should read the category from the URL", async () => {
    const screen = await render(<CategoryFilter />, {
      wrapper: withNuqsTestingAdapter({ searchParams: "?category=D" }),
    });

    expect(screen.getByRole("radio").all()).toHaveLength(5);
    await expect
      .element(screen.getByRole("radio", { name: "Category D" }))
      .toBeChecked();
  });

  it("should write the category shallowly and capture the change", async () => {
    const screen = await render(<CategoryFilter />, { wrapper });

    await screen.getByRole("radio", { name: "Category E" }).click();

    await expect
      .poll(() =>
        onUrlUpdate.mock.calls.at(-1)?.[0].searchParams.get("category"),
      )
      .toBe("E");
    expect(onUrlUpdate.mock.calls.at(-1)?.[0].options.shallow).toBe(true);
    expect(capture).toHaveBeenCalledWith("dashboard_filter_changed", {
      filter: "category",
      value: "E",
    });
  });
});

describe("RangeFilter", () => {
  it("should read the range from the URL", async () => {
    const screen = await render(<RangeFilter />, {
      wrapper: withNuqsTestingAdapter({ searchParams: "?range=6" }),
    });

    await expect
      .element(screen.getByRole("radio", { name: "Last 6" }))
      .toBeChecked();
  });

  it("should write the range shallowly and capture the change", async () => {
    const screen = await render(<RangeFilter />, { wrapper });

    await screen.getByRole("radio", { name: "Last 24" }).click();

    await expect
      .poll(() => onUrlUpdate.mock.calls.at(-1)?.[0].searchParams.get("range"))
      .toBe("24");
    expect(onUrlUpdate.mock.calls.at(-1)?.[0].options.shallow).toBe(true);
    expect(capture).toHaveBeenCalledWith("dashboard_filter_changed", {
      filter: "range",
      value: "24",
    });
  });
});
