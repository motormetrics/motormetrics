"use client";

import { Typography } from "@heroui/react";
import { Sidebar, useSidebar } from "@heroui-pro/react";
import { authClient } from "@web/app/admin/lib/auth-client";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

/** Who is signed in, and the way out. */
export function Account() {
  const { isMobile, isOpen } = useSidebar();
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
      {/* The email does not fit the icon strip; Sign Out shrinks to its icon. */}
      {isMobile || isOpen ? (
        <Typography.Paragraph className="truncate px-2" color="muted" size="xs">
          {session?.user?.email}
        </Typography.Paragraph>
      ) : null}
      <Sidebar.Menu aria-label="Account">
        <Sidebar.MenuItem
          id="sign-out"
          onAction={handleSignOut}
          textValue="Sign Out"
        >
          <Sidebar.MenuIcon>
            <LogOut className="size-4" />
          </Sidebar.MenuIcon>
          <Sidebar.MenuLabel>Sign Out</Sidebar.MenuLabel>
        </Sidebar.MenuItem>
      </Sidebar.Menu>
    </>
  );
}
