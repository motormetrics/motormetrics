"use client";

import { Button, Typography } from "@heroui/react";
import { authClient } from "@web/app/admin/lib/auth-client";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

/** Who is signed in, and the way out. */
export function Account() {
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
