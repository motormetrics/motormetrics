import { describe, expect, it } from "vitest";
import { counted, progress } from "./motion";

describe("progress", () => {
  it("holds at 0 before the move starts", () => {
    expect(progress(0, 30, 1, 0.6)).toBe(0);
  });

  it("holds at 1 once the move ends", () => {
    expect(progress(90, 30, 1, 0.6)).toBe(1);
  });

  it("is past halfway at the midpoint, since it settles gently", () => {
    expect(progress(39, 30, 1, 0.6)).toBeGreaterThan(0.5);
  });
});

describe("counted", () => {
  it("shows whole numbers on the way up", () => {
    expect(counted(13908, 0.5)).toBe(6954);
    expect(Number.isInteger(counted(13908, 0.333))).toBe(true);
  });

  it("lands on the exact value", () => {
    expect(counted(13908, 1)).toBe(13908);
  });
});
