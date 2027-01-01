import { Account } from "@web/app/admin/components/account";
import { AppShell } from "@web/components/app-shell";
import { Gavel } from "lucide-react";
import { vi } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";

const navigation = vi.hoisted(() => ({ pathname: "/" }));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ push: vi.fn() }),
}));

const { signOut } = vi.hoisted(() => ({ signOut: vi.fn() }));

vi.mock("@web/app/admin/lib/auth-client", () => ({
  authClient: {
    signOut,
    useSession: () => ({ data: { user: { email: "admin@example.com" } } }),
  },
}));

describe("AppShell", () => {
  beforeEach(async () => {
    await page.viewport(1280, 800);
  });

  afterEach(() => {
    navigation.pathname = "/";
  });

  it("should mark the matching sidebar row as the current page", async () => {
    navigation.pathname = "/coe/pqp";

    const screen = await render(<AppShell>Page</AppShell>);

    await expect
      .element(screen.getByRole("row", { name: "PQP rates" }))
      .toHaveAttribute("data-current", "true");
    await expect
      .element(screen.getByRole("row", { name: "Bidding results" }))
      .not.toHaveAttribute("data-current", "true");
  });

  it("should mark the deepest match, not its section overview", async () => {
    navigation.pathname = "/cars/makes/bmw";

    const screen = await render(<AppShell>Page</AppShell>);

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
      <AppShell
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
      </AppShell>,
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

  it("should mark and open the current group from the icon strip", async () => {
    navigation.pathname = "/coe/pqp";

    const screen = await render(<AppShell>Page</AppShell>);
    const group = screen.getByRole("row", { name: "COE", exact: true });
    const link = screen.getByRole("row", { name: "PQP rates" });

    await expect.element(group).not.toHaveAttribute("data-current", "true");

    await screen
      .getByRole("banner")
      .getByRole("button", { name: "Toggle sidebar" })
      .click();
    await expect.element(link).not.toBeInTheDocument();
    await expect.element(group).toHaveAttribute("data-current", "true");

    await group.click();
    await expect.element(link).toBeVisible();
  });

  it("should mark a closed group that holds the current page", async () => {
    navigation.pathname = "/coe/pqp";

    const screen = await render(<AppShell>Page</AppShell>);
    const group = screen.getByRole("row", { name: "COE", exact: true });

    await expect.element(group).not.toHaveAttribute("data-current", "true");

    await group.click();
    await expect
      .element(screen.getByRole("row", { name: "PQP rates" }))
      .not.toBeInTheDocument();
    await expect.element(group).toHaveAttribute("data-current", "true");
  });

  it("should keep admin sign-out in the icon strip", async () => {
    const screen = await render(<AppShell footer={<Account />}>Page</AppShell>);

    await screen
      .getByRole("banner")
      .getByRole("button", { name: "Toggle sidebar" })
      .click();
    await expect
      .element(screen.getByRole("row", { name: "PQP rates" }))
      .not.toBeInTheDocument();
    await expect
      .element(screen.getByText("admin@example.com"))
      .not.toBeInTheDocument();
    await screen.getByRole("row", { name: "Sign Out" }).click();

    expect(signOut).toHaveBeenCalledOnce();
  });
});
