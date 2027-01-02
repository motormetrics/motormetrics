import { type Faq, PageFaq } from "@web/components/shared/page-faq";
import posthog from "posthog-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

vi.mock("posthog-js", () => ({
  default: { capture: vi.fn() },
}));

const FAQS: Faq[] = [
  {
    question: "How is the PARF rebate calculated?",
    answer: "It is a percentage of the ARF paid, set by the car's age.",
  },
  {
    question: "What is the difference between Cat A and Cat B?",
    answer: "Category A is for smaller cars; Category B for larger ones.",
  },
];

describe("PageFaq", () => {
  beforeEach(() => {
    vi.mocked(posthog.capture).mockClear();
  });

  it("should render every question under the section heading", async () => {
    const screen = await render(<PageFaq faqs={FAQS} />);

    await expect
      .element(screen.getByRole("heading", { name: "Common questions" }))
      .toBeInTheDocument();
    for (const { question } of FAQS) {
      await expect
        .element(screen.getByRole("button", { name: question }))
        .toBeInTheDocument();
    }
  });

  it("should keep every question collapsed by default", async () => {
    const screen = await render(<PageFaq faqs={FAQS} />);

    for (const { question } of FAQS) {
      await expect
        .element(screen.getByRole("button", { name: question }))
        .toHaveAttribute("aria-expanded", "false");
    }
  });

  it("should keep the collapsed answers in the DOM for crawlers", async () => {
    const screen = await render(<PageFaq faqs={FAQS} />);

    for (const { answer } of FAQS) {
      expect(screen.container.textContent).toContain(answer);
    }
  });

  it("should expand the first question when expandFirst is set", async () => {
    const screen = await render(<PageFaq expandFirst faqs={FAQS} />);

    await expect
      .element(screen.getByRole("button", { name: FAQS[0].question }))
      .toHaveAttribute("aria-expanded", "true");
    await expect
      .element(screen.getByRole("button", { name: FAQS[1].question }))
      .toHaveAttribute("aria-expanded", "false");
  });

  it("should expand a question when it is selected", async () => {
    const screen = await render(<PageFaq faqs={FAQS} />);
    const trigger = screen.getByRole("button", { name: FAQS[1].question });

    await trigger.click();

    await expect.element(trigger).toHaveAttribute("aria-expanded", "true");
    await expect.element(screen.getByText(FAQS[1].answer)).toBeVisible();
  });

  it("should record a question when it opens, not when it closes", async () => {
    const screen = await render(<PageFaq expandFirst faqs={FAQS} />);
    const trigger = screen.getByRole("button", { name: FAQS[1].question });
    expect(posthog.capture).not.toHaveBeenCalled();

    await trigger.click();
    await trigger.click();

    await expect.element(trigger).toHaveAttribute("aria-expanded", "false");
    expect(posthog.capture).toHaveBeenCalledExactlyOnceWith("faq_opened", {
      question: FAQS[1].question,
    });
  });
});
