"use server";

import { requireSocial } from "@web/lib/social/auth";
import {
  changeSocialPost,
  createSocialDraft,
  deleteSocialPost,
  publishToInstagram,
  saveSocialDraft,
} from "@web/lib/social/content";
import {
  type DraftInput,
  type PostAction,
  postActions,
  type SocialResult,
} from "@web/lib/social/types";
import { SocialError } from "@web/lib/social/validation";
import { revalidatePath } from "next/cache";
import { z } from "zod";

const target = z.object({
  id: z.uuid(),
  lockVersion: z.number().int().positive(),
});
const change = target.extend({
  action: z.enum(postActions),
  options: z
    .strictObject({
      revisionId: z.uuid().optional(),
      comment: z.string().trim().max(2000).optional(),
    })
    .optional(),
});
async function mutate(
  operation: () => Promise<{ id: string; lockVersion: number }>,
): Promise<SocialResult> {
  try {
    const result = await operation();
    revalidatePath("/admin/content/social");
    revalidatePath(`/admin/content/social/${result.id}`);
    return { success: true, ...result };
  } catch (error) {
    if (error instanceof SocialError)
      return { success: false, error: error.message };
    if (error instanceof z.ZodError)
      return { success: false, error: error.issues[0].message };
    console.error(
      "[social] Could not save content",
      error instanceof Error ? error.name : "Unknown error",
    );
    return {
      success: false,
      error: "Could not update the post. Please try again.",
    };
  }
}

export async function createDraft(input: DraftInput) {
  return mutate(async () =>
    createSocialDraft(await requireSocial("edit"), input),
  );
}

export async function saveDraft(
  id: string,
  lockVersion: number,
  input: DraftInput,
) {
  return mutate(async () => {
    const actor = await requireSocial("edit");
    target.parse({ id, lockVersion });
    return saveSocialDraft(actor, id, lockVersion, input);
  });
}

export async function changePost(
  id: string,
  lockVersion: number,
  action: PostAction,
  options?: { revisionId?: string; comment?: string },
) {
  return mutate(async () => {
    const parsed = change.parse({ id, lockVersion, action, options });
    const permission =
      action === "approve" || action === "request_changes"
        ? "approve"
        : action === "archive" || action === "unarchive"
          ? "archive"
          : "edit";
    return changeSocialPost(
      await requireSocial(permission),
      id,
      lockVersion,
      action,
      parsed.options,
    );
  });
}

export async function deletePost(id: string, lockVersion: number) {
  return mutate(async () => {
    await requireSocial("archive");
    target.parse({ id, lockVersion });
    return deleteSocialPost(id, lockVersion);
  });
}

export async function publishInstagram(
  id: string,
  revisionId: string,
): Promise<
  | { success: true; permalink: string | null }
  | { success: false; error: string }
> {
  try {
    const actor = await requireSocial("approve");
    const input = z.object({ id: z.uuid(), revisionId: z.uuid() }).parse({
      id,
      revisionId,
    });
    const { permalink } = await publishToInstagram(
      input.id,
      input.revisionId,
      actor,
    );
    revalidatePath(`/admin/content/social/${input.id}`);
    return { success: true, permalink };
  } catch (error) {
    if (error instanceof SocialError)
      return { success: false, error: error.message };
    console.error(
      "[social] Could not publish to Instagram",
      error instanceof Error ? error.name : "Unknown error",
    );
    return {
      success: false,
      error: "Could not publish to Instagram. Please try again.",
    };
  }
}
