import { requireSocial } from "@web/lib/social/auth";
import { describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  getSession: vi.fn(),
  userHasPermission: vi.fn(),
}));
vi.mock("@web/lib/auth", () => ({ auth: { api } }));
vi.mock("next/headers", () => ({ headers: () => new Headers() }));

describe("social permissions", () => {
  it("should reject anonymous access before checking roles", async () => {
    api.getSession.mockResolvedValueOnce(null);
    await expect(requireSocial("read")).rejects.toThrow("Unauthorised");
    expect(api.userHasPermission).not.toHaveBeenCalled();
  });
  it("should check the signed-in user's grant for each action", async () => {
    api.getSession.mockResolvedValue({ user: { id: "viewer" }, session: {} });
    api.userHasPermission
      .mockResolvedValueOnce({ success: false })
      .mockResolvedValueOnce({ success: true });
    await expect(requireSocial("archive")).rejects.toThrow("Unauthorised");
    expect(api.userHasPermission).toHaveBeenCalledWith(
      expect.objectContaining({
        body: { userId: "viewer", permissions: { social: ["archive"] } },
      }),
    );
    await expect(requireSocial("read")).resolves.toBe("viewer");
  });
  it("should prevent approval on behalf of an impersonated user", async () => {
    api.getSession.mockResolvedValueOnce({
      user: { id: "viewer" },
      session: { impersonatedBy: "admin" },
    });
    api.userHasPermission.mockResolvedValue({ success: true });
    await expect(requireSocial("approve")).rejects.toThrow("Unauthorised");
  });
});
