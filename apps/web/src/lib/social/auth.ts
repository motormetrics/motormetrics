import { auth } from "@web/lib/auth";
import { SocialError } from "@web/lib/social/validation";
import { headers } from "next/headers";

export async function requireSocial(
  permission: "read" | "edit" | "approve" | "archive",
) {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session || (permission === "approve" && session.session.impersonatedBy))
    throw new SocialError("Unauthorised");
  const grant = await auth.api.userHasPermission({
    headers: requestHeaders,
    body: { userId: session.user.id, permissions: { social: [permission] } },
  });
  if (!grant.success) throw new SocialError("Unauthorised");
  return session.user.id;
}
