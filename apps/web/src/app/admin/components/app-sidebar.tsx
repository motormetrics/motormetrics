"use client";

import { Button, Typography } from "@heroui/react";
import { authClient } from "@web/app/admin/lib/auth-client";
import { InsetVariant } from "@web/components/inset-variant";
import { ADMIN_SIDEBAR_GROUPS } from "@web/config/navigation";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { toast } from "sonner";

/** Who is signed in, and the way out. */
function Account() {
  const router = useRouter();
  const { data: session } = authClient.useSession();

  const handleSignOut = async () => {
    await authClient.signOut({
      fetchOptions: {
        onSuccess: () => {
          toast.success("Signed out successfully");
          router.push("/admin/login");
        },
        onError: (ctx) => {
          toast.error(ctx.error.message || "Failed to sign out");
        },
      },
    });
  };

  return (
    <>
      <Typography.Paragraph className="truncate px-2" color="muted" size="xs">
        {session?.user?.email}
      </Typography.Paragraph>
      {/* A ghost button's own colour is near black, lost on the band. */}
      <Button
        className="text-foreground"
        fullWidth
        onPress={handleSignOut}
        variant="ghost"
      >
        <LogOut className="size-4" />
        Sign Out
      </Button>
    </>
  );
}

/** The site's sidebar with the admin sections in it. */
export const AppSidebar = ({ children }: { children: ReactNode }) => (
  <InsetVariant
    footer={<Account />}
    groups={ADMIN_SIDEBAR_GROUPS}
    homeUrl="/admin"
  >
    {children}
  </InsetVariant>
);
