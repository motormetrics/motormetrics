import { requireSocial } from "@web/lib/social/auth";
import {
  encodeState,
  InstagramError,
  loginUrl,
  proxyCallbackUrl,
  publicUrl,
  stateCookie,
} from "@web/lib/social/instagram";
import { cookies } from "next/headers";

export async function GET(request: Request) {
  if (!(await requireSocial("edit").catch(() => null)))
    return Response.json({ error: "Unauthorised" }, { status: 403 });
  const nonce = crypto.randomUUID();
  const origin = publicUrl(request, "/").origin;
  try {
    const location = loginUrl(proxyCallbackUrl(), encodeState(nonce, origin));
    (await cookies()).set(stateCookie, nonce, {
      httpOnly: true,
      secure: true,
      sameSite: "lax",
      path: "/api/admin/social/instagram",
      maxAge: 600,
    });
    return Response.redirect(location, 302);
  } catch (error) {
    if (error instanceof InstagramError)
      return Response.json({ error: error.message }, { status: 503 });
    throw error;
  }
}
