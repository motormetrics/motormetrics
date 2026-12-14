import { auth } from "@web/lib/auth";
import { symmetricDecrypt, symmetricEncrypt } from "better-auth/crypto";
import { z } from "zod";

// Instagram API with Unified Login: Facebook Login for Business issues a
// business integration system user token, and the shared Instagram accounts
// come from /me/assigned_instagram_accounts.
const graph = "https://graph.facebook.com/v27.0";
export const stateCookie = "instagram_oauth_state";

export class InstagramError extends Error {}

function config() {
  const appId = process.env.META_APP_ID?.trim();
  const appSecret = process.env.META_APP_SECRET?.trim();
  const configId = process.env.META_INSTAGRAM_CONFIG_ID?.trim();
  if (!appId || !appSecret || !configId)
    throw new InstagramError("Instagram is not configured.");
  return { appId, appSecret, configId };
}

// Behind a proxy (portless locally) request.url carries the internal host, so
// use the forwarded one. Meta rejects any redirect URI it has not registered.
export function publicUrl(request: Request, path: string) {
  const internal = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") ?? internal.host;
  const proto =
    request.headers.get("x-forwarded-proto") ?? internal.protocol.slice(0, -1);
  return new URL(path, `${proto}://${host}`);
}

const callbackPath = "/api/admin/social/instagram/callback";

// Meta only accepts registered redirect URIs, and has no wildcards, so every
// environment sends Meta to the production callback. The state carries the
// origin that started the flow, and production forwards the code back there
// (the same idea as Better Auth's OAuth proxy). The code is exchanged where it
// started, with this same redirect URI.
// Pinned to production: it is the only callback registered with Meta, and
// BETTER_AUTH_URL differs per environment.
export function proxyCallbackUrl() {
  return new URL(callbackPath, "https://motormetrics.app").toString();
}

export function originCallbackUrl(origin: string, search: URLSearchParams) {
  const url = new URL(callbackPath, origin);
  url.search = search.toString();
  return url;
}

const stateSchema = z.object({ nonce: z.string().min(1), origin: z.url() });

export function encodeState(nonce: string, origin: string) {
  return Buffer.from(JSON.stringify({ nonce, origin })).toString("base64url");
}

export function decodeState(state: string | null) {
  if (!state) return null;
  try {
    const parsed = stateSchema.safeParse(
      JSON.parse(Buffer.from(state, "base64url").toString()),
    );
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function isTrustedOrigin(origin: string) {
  return (await auth.$context).isTrustedOrigin(origin);
}

export function loginUrl(redirectUri: string, state: string) {
  const { appId, configId } = config();
  const url = new URL("https://www.facebook.com/dialog/oauth");
  url.search = new URLSearchParams({
    client_id: appId,
    config_id: configId,
    redirect_uri: redirectUri,
    response_type: "code",
    state,
  }).toString();
  return url.toString();
}

const tokenSchema = z.object({ access_token: z.string().min(1) });
const accountsSchema = z.object({
  data: z.array(z.object({ id: z.string(), username: z.string() })),
});

async function graphGet<T>(
  path: string,
  params: Record<string, string>,
  schema: z.ZodType<T>,
) {
  const url = new URL(`${graph}${path}`);
  url.search = new URLSearchParams(params).toString();
  const response = await fetch(url, { cache: "no-store" });
  const parsed = schema.safeParse(await response.json().catch(() => null));
  if (!response.ok || !parsed.success)
    throw new InstagramError(
      `Meta request to ${path} failed (${response.status}).`,
    );
  return parsed.data;
}

export async function exchangeCode(code: string, redirectUri: string) {
  const { appId, appSecret } = config();
  const { access_token } = await graphGet(
    "/oauth/access_token",
    {
      client_id: appId,
      client_secret: appSecret,
      redirect_uri: redirectUri,
      code,
    },
    tokenSchema,
  );
  return access_token;
}

export async function assignedAccounts(accessToken: string) {
  const { data } = await graphGet(
    "/me/assigned_instagram_accounts",
    { fields: "id,username", access_token: accessToken },
    accountsSchema,
  );
  return data;
}

// Same keying Better Auth uses for its own secrets (e.g. TOTP), so rotating
// BETTER_AUTH_SECRET(S) covers this token too.
async function tokenKey() {
  return (await auth.$context).secretConfig;
}

export async function encryptToken(token: string) {
  return symmetricEncrypt({ key: await tokenKey(), data: token });
}

export async function decryptToken(stored: string) {
  return symmetricDecrypt({ key: await tokenKey(), data: stored });
}
