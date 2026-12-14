import { db } from "@motormetrics/database/client";
import { socialAccounts } from "@motormetrics/database/schema";
import { requireSocial } from "@web/lib/social/auth";
import {
  assignedAccounts,
  decodeState,
  encryptToken,
  exchangeCode,
  InstagramError,
  isTrustedOrigin,
  originCallbackUrl,
  proxyCallbackUrl,
  publicUrl,
  stateCookie,
} from "@web/lib/social/instagram";
import { sql } from "drizzle-orm";
import { cookies } from "next/headers";

function back(request: Request, result: string) {
  const url = publicUrl(request, "/admin/content/social");
  url.searchParams.set("instagram", result);
  return Response.redirect(url, 303);
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const state = decodeState(params.get("state"));
  // Proxy hop: Meta always returns to production. Send the code back to the
  // trusted origin that started the flow; it holds the state cookie.
  if (state && state.origin !== publicUrl(request, "/").origin) {
    if (!(await isTrustedOrigin(state.origin)))
      return Response.json({ error: "Untrusted origin." }, { status: 400 });
    return Response.redirect(originCallbackUrl(state.origin, params), 302);
  }
  const connectedBy = await requireSocial("edit").catch(() => null);
  if (!connectedBy)
    return Response.json({ error: "Unauthorised" }, { status: 403 });
  const store = await cookies();
  const expected = store.get(stateCookie)?.value;
  store.delete({ name: stateCookie, path: "/api/admin/social/instagram" });
  const code = params.get("code");
  if (!expected || state?.nonce !== expected) return back(request, "invalid");
  if (!code) return back(request, "cancelled");
  try {
    const token = await exchangeCode(code, proxyCallbackUrl());
    const accounts = await assignedAccounts(token);
    if (accounts.length === 0) return back(request, "no-account");
    const accessToken = await encryptToken(token);
    await db
      .insert(socialAccounts)
      .values(
        accounts.map((account) => ({
          platform: "instagram" as const,
          externalId: account.id,
          username: account.username,
          accessToken,
          connectedBy,
        })),
      )
      .onConflictDoUpdate({
        target: [socialAccounts.platform, socialAccounts.externalId],
        // Drizzle has no helper for the `excluded` row of an upsert.
        set: {
          username: sql`excluded.username`,
          accessToken: sql`excluded.access_token`,
          connectedBy: sql`excluded.connected_by`,
          updatedAt: new Date(),
        },
      });
    return back(request, "connected");
  } catch (error) {
    if (error instanceof InstagramError) {
      console.error(error.message);
      return back(request, "failed");
    }
    throw error;
  }
}
