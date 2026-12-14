import { SocialEditor } from "@web/app/admin/(dashboard)/content/social/[id]/social-editor";
import { getSocialPost } from "@web/app/admin/queries/social";
import { notFound } from "next/navigation";

export default async function SocialDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const post = await getSocialPost(id);
  if (!post) notFound();
  return <SocialEditor key={post.id} post={post} />;
}
