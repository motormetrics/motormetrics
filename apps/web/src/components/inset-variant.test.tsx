import { InsetVariant } from "@web/components/inset-variant";
import { Gavel } from "lucide-react";
import { vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";

const navigation = vi.hoisted(() => ({ pathname: "/" }));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ push: vi.fn() }),
}));

describe("InsetVariant", () => {
  beforeEach(async () => {
    await page.viewport(1280, 800);
  });

  afterEach(() => {
    navigation.pathname = "/";
  });

  it("should mark the matching sidebar row as the current page", async () => {
    navigation.pathname = "/coe/pqp";

    const screen = await render(<InsetVariant>Page</InsetVariant>);

    await expect
      .element(screen.getByRole("row", { name: "PQP rates" }))
      .toHaveAttribute("data-current", "true");
    await expect
      .element(screen.getByRole("row", { name: "Bidding results" }))
      .not.toHaveAttribute("data-current", "true");
  });

  it("should mark the deepest match, not its section overview", async () => {
    navigation.pathname = "/cars/makes/bmw";

    const screen = await render(<InsetVariant>Page</InsetVariant>);

    await expect
      .element(screen.getByRole("row", { name: "Makes" }))
      .toHaveAttribute("data-current", "true");
    await expect
      .element(screen.getByRole("row", { name: "New registrations" }))
      .not.toHaveAttribute("data-current", "true");
  });

  it("should render the given groups and match home only on itself", async () => {
    navigation.pathname = "/admin/content/blog/create";

    const screen = await render(
      <InsetVariant
        footer="Admin footer"
        groups={[
          {
            label: "Dashboard",
            icon: Gavel,
            items: [{ title: "Dashboard", url: "/admin" }],
          },
          {
            label: "Content",
            icon: Gavel,
            items: [
              { title: "Blog", url: "/admin/content/blog" },
              { title: "Announcements", url: "/admin/content/announcements" },
            ],
          },
        ]}
        homeUrl="/admin"
      >
        Page
      </InsetVariant>,
    );

    await expect
      .element(screen.getByRole("row", { name: "Blog" }))
      .toHaveAttribute("data-current", "true");
    await expect
      .element(screen.getByRole("row", { name: "Dashboard" }))
      .not.toHaveAttribute("data-current", "true");
    await expect
      .element(screen.getByRole("row", { name: "PQP rates" }))
      .not.toBeInTheDocument();
    await expect.element(screen.getByText("Admin footer")).toBeVisible();
  });
});
