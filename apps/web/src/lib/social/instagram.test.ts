import {
  decodeState,
  encodeState,
  loginUrl,
  originCallbackUrl,
  proxyCallbackUrl,
  publicUrl,
} from "@web/lib/social/instagram";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@web/lib/auth", () => ({ auth: {} }));

afterEach(() => vi.unstubAllEnvs());

describe("instagram oauth proxy", () => {
  it("should round-trip the nonce and origin through the state", () => {
    const state = encodeState("nonce", "https://dev.motormetrics.localhost");
    expect(decodeState(state)).toEqual({
      nonce: "nonce",
      origin: "https://dev.motormetrics.localhost",
    });
  });

  it("should reject a missing or tampered state", () => {
    expect(decodeState(null)).toBeNull();
    expect(decodeState("not-base64-json")).toBeNull();
    expect(
      decodeState(Buffer.from('{"nonce":"n"}').toString("base64url")),
    ).toBeNull();
  });

  it("should always send Meta to the production callback", () => {
    vi.stubEnv("META_APP_ID", "app");
    vi.stubEnv("META_APP_SECRET", "secret");
    vi.stubEnv("META_INSTAGRAM_CONFIG_ID", "config");
    const url = new URL(loginUrl(proxyCallbackUrl(), "state"));
    expect(url.searchParams.get("redirect_uri")).toBe(
      "https://motormetrics.app/api/admin/social/instagram/callback",
    );
    expect(url.searchParams.get("config_id")).toBe("config");
  });

  it("should forward the code and state to the origin callback", () => {
    const url = originCallbackUrl(
      "https://dev.motormetrics.localhost",
      new URLSearchParams({ code: "abc", state: "xyz" }),
    );
    expect(url.toString()).toBe(
      "https://dev.motormetrics.localhost/api/admin/social/instagram/callback?code=abc&state=xyz",
    );
  });

  it("should use the forwarded host behind a proxy", () => {
    const request = new Request("https://localhost:4825/x", {
      headers: {
        "x-forwarded-host": "dev.motormetrics.localhost",
        "x-forwarded-proto": "https",
      },
    });
    expect(publicUrl(request, "/").origin).toBe(
      "https://dev.motormetrics.localhost",
    );
  });
});
