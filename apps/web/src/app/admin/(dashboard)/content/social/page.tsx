import { SocialLibrary } from "@web/app/admin/(dashboard)/content/social/components/social-library";
import { getSocialPosts } from "@web/app/admin/queries/social";

export const metadata = {
  title: "Social Media",
  robots: { index: false, follow: false },
};

export default async function SocialMediaPage() {
  const posts = await getSocialPosts();
  return <SocialLibrary posts={posts} />;
}
