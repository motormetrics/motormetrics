import {
  buildCarsFaqs,
  describeMakesThisYear,
  type MakesThisYear,
} from "@web/app/(main)/(dashboard)/cars/components/faq-data";
import { describe, expect, it, vi } from "vitest";

vi.mock("@web/queries/cars/dimension-stats", () => ({}));
vi.mock("@web/queries/cars/latest-month", () => ({}));
vi.mock("@web/queries/cars/monthly-registrations", () => ({}));

const makesThisYear: MakesThisYear = {
  month: "2026-11",
  makes: [
    { count: 6000, name: "MERCEDES BENZ", share: 60 },
    { count: 3000, name: "BMW", share: 30 },
    { count: 1000, name: "AUDI", share: 10 },
  ],
};

const leadingMakeFaq = (faqs: ReturnType<typeof buildCarsFaqs>) =>
  faqs.find((faq) => faq.question.startsWith("Which car make"));

describe("describeMakesThisYear", () => {
  it("should set the leading make against the whole market", () => {
    expect(describeMakesThisYear(makesThisYear)).toBe(
      "Mercedes-Benz leads Singapore's new car registrations in 2026, with 6,000 of 10,000 to November. See all 3 makes, fuel types and vehicle types, from LTA data.",
    );
  });
});

describe("buildCarsFaqs", () => {
  it("should name the three leading makes for the year to date", () => {
    expect(leadingMakeFaq(buildCarsFaqs(undefined, makesThisYear))).toEqual({
      question:
        "Which car make has the most new registrations in Singapore in 2026?",
      answer:
        "Mercedes-Benz, with 6,000 new cars from January to November 2026, or 60.0% of the total. BMW is second with 3,000 and Audi third with 1,000. Source: LTA.",
    });
  });

  it("should give a single month in January", () => {
    const faqs = buildCarsFaqs(undefined, {
      ...makesThisYear,
      month: "2027-01",
    });

    expect(leadingMakeFaq(faqs)?.answer).toContain("in January 2027,");
  });

  it("should leave the leading make out without figures", () => {
    expect(leadingMakeFaq(buildCarsFaqs())).toBeUndefined();
  });
});
