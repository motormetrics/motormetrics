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

const containerSchema = z.object({ id: z.string() });
const statusSchema = z.object({ status_code: z.string() });
const permalinkSchema = z.object({ permalink: z.string().optional() });
const listedSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      permalink: z.string().optional(),
      timestamp: z.string(),
      media_product_type: z.string(),
    }),
  ),
});

async function graphPost<T>(
  path: string,
  params: Record<string, string>,
  schema: z.ZodType<T>,
) {
  const response = await fetch(`${graph}${path}`, {
    method: "POST",
    body: new URLSearchParams(params),
    cache: "no-store",
  });
  const parsed = schema.safeParse(await response.json().catch(() => null));
  if (!response.ok || !parsed.success)
    throw new InstagramError(
      `Meta request to ${path} failed (${response.status}).`,
    );
  return parsed.data;
}

export function instagramCaption(caption: {
  body: string;
  hashtags?: string[];
}) {
  const tags = (caption.hashtags ?? [])
    .map((tag) => (tag.startsWith("#") ? tag : `#${tag}`))
    .join(" ");
  return [caption.body.trim(), tags].filter(Boolean).join("\n\n");
}

type MediaType = "REELS" | "STORIES";
interface Account {
  accountId: string;
  accessToken: string;
}

// A container is recorded just before Meta is asked to publish it, so a later
// attempt can ask Meta what became of it instead of uploading a second copy.
export interface PublishClaim {
  containerId: string;
  startedAt: string;
}

async function containerStatus(containerId: string, accessToken: string) {
  const { status_code } = await graphGet(
    `/${containerId}`,
    { fields: "status_code", access_token: accessToken },
    statusSchema,
  );
  return status_code;
}

// Uploads the video and waits until Meta has processed it. Nothing is public
// yet: an unpublished container expires after a day.
async function prepareContainer({
  accountId,
  accessToken,
  mediaType,
  caption,
  video,
  pollMs,
  timeoutMs,
}: Account & {
  mediaType: MediaType;
  caption?: string;
  video: ArrayBuffer;
  pollMs: number;
  timeoutMs: number;
}) {
  const container = await graphPost(
    `/${accountId}/media`,
    {
      media_type: mediaType,
      upload_type: "resumable",
      ...(caption ? { caption } : {}),
      access_token: accessToken,
    },
    containerSchema,
  );
  const upload = await fetch(
    `https://rupload.facebook.com/ig-api-upload/v27.0/${container.id}`,
    {
      method: "POST",
      headers: {
        Authorization: `OAuth ${accessToken}`,
        offset: "0",
        file_size: String(video.byteLength),
      },
      body: video,
      cache: "no-store",
    },
  );
  if (!upload.ok) {
    // Meta explains a rejected upload only in the body; keep it short.
    const reason = (await upload.text().catch(() => "")).slice(0, 500);
    throw new InstagramError(
      `Meta video upload failed (${upload.status})${reason ? `: ${reason}` : "."}`,
    );
  }
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const status = await containerStatus(container.id, accessToken);
    if (status === "FINISHED") return container.id;
    if (status === "ERROR" || status === "EXPIRED")
      throw new InstagramError(`Meta could not process the video (${status}).`);
    if (Date.now() > deadline)
      throw new InstagramError("Meta is still processing the video.");
    await new Promise((resolve) => setTimeout(resolve, pollMs));
  }
}

const minute = 60_000;

// What became of an earlier attempt. Throws while Meta cannot say.
export async function claimOutcome(
  account: Account,
  mediaType: MediaType,
  claim: PublishClaim & { claimedAt: Date },
) {
  const status = await containerStatus(claim.containerId, account.accessToken);
  if (status === "IN_PROGRESS")
    throw new InstagramError("Meta is still publishing the video.");
  return {
    status,
    published:
      status === "PUBLISHED"
        ? await findPublished(account, mediaType, claim)
        : null,
  };
}

// A published container does not say which post it became, so look for the one
// posted while it was being published. The post is live either way: when the
// lookup fails or is ambiguous its id stays unknown rather than guessed, as
// the id is later used to delete it.
async function findPublished(
  { accountId, accessToken }: Account,
  mediaType: MediaType,
  { startedAt, claimedAt }: PublishClaim & { claimedAt: Date },
) {
  const listed = await graphGet(
    `/${accountId}/${mediaType === "REELS" ? "media" : "stories"}`,
    {
      fields: "id,permalink,timestamp,media_product_type",
      access_token: accessToken,
    },
    listedSchema,
  ).catch(() => ({ data: [] }));
  const from = Date.parse(startedAt) - minute;
  const until = claimedAt.getTime() + 10 * minute;
  const [match, ...others] = listed.data.filter((item) => {
    const posted = Date.parse(item.timestamp);
    return (
      item.media_product_type === (mediaType === "REELS" ? "REELS" : "STORY") &&
      posted >= from &&
      posted <= until
    );
  });
  return match && others.length === 0
    ? { mediaId: match.id, permalink: match.permalink ?? null }
    : { mediaId: null, permalink: null };
}

// Reels and Stories through a resumable upload: the decrypted bytes go
// straight to Meta, so no public URL for the video ever exists. Stories take
// no caption. An image Story would need a public image_url, so Stories are
// videos too. `claim` runs once the video is ready and before it goes live;
// if it throws, nothing is published. `earlier` is the claim of an attempt
// whose outcome was never recorded.
export async function publishVideo({
  accountId,
  accessToken,
  mediaType,
  caption,
  video,
  earlier,
  claim,
  pollMs = 5000,
  timeoutMs = 240_000,
}: Account & {
  mediaType: MediaType;
  caption?: string;
  video: ArrayBuffer;
  earlier?: PublishClaim & { claimedAt: Date };
  claim: (claim: PublishClaim) => Promise<unknown>;
  pollMs?: number;
  timeoutMs?: number;
}): Promise<{ mediaId: string | null; permalink: string | null }> {
  let containerId: string | undefined;
  if (earlier) {
    const { status, published } = await claimOutcome(
      { accountId, accessToken },
      mediaType,
      earlier,
    );
    if (published) return published;
    // Ready but never published. An ERROR or EXPIRED container never will be,
    // so those start again.
    if (status === "FINISHED") containerId = earlier.containerId;
  }
  const startedAt = new Date().toISOString();
  containerId ??= await prepareContainer({
    accountId,
    accessToken,
    mediaType,
    caption,
    video,
    pollMs,
    timeoutMs,
  });
  await claim({ containerId, startedAt });
  const published = await graphPost(
    `/${accountId}/media_publish`,
    { creation_id: containerId, access_token: accessToken },
    containerSchema,
  );
  const { permalink } = await graphGet(
    `/${published.id}`,
    { fields: "permalink", access_token: accessToken },
    permalinkSchema,
  ).catch(() => ({ permalink: undefined }));
  return { mediaId: published.id, permalink: permalink ?? null };
}

const deletedSchema = z.object({ success: z.literal(true) });
const metaErrorSchema = z.object({ error: z.object({ message: z.string() }) });

// Removes a published Reel or Story. Meta needs instagram_manage_contents on
// the token, so an account connected before that permission was added has to
// be reconnected.
export async function deleteMedia(mediaId: string, accessToken: string) {
  const url = new URL(`${graph}/${encodeURIComponent(mediaId)}`);
  url.search = new URLSearchParams({ access_token: accessToken }).toString();
  const response = await fetch(url, { method: "DELETE", cache: "no-store" });
  const body: unknown = await response.json().catch(() => null);
  if (response.ok && deletedSchema.safeParse(body).success) return;
  const reason = metaErrorSchema.safeParse(body);
  throw new InstagramError(
    `Meta could not delete the post (${response.status})${
      reason.success ? `: ${reason.data.error.message.slice(0, 300)}` : "."
    }${
      // Meta answers 400 for a post it no longer has, among other things.
      response.status === 400
        ? " If it is already gone from Instagram, duplicate this post and archive this one."
        : ""
    }`,
  );
}
