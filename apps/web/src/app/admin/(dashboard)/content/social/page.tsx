import { SocialLibrary } from "@web/app/admin/(dashboard)/content/social/components/social-library";
import {
  getInstagramAccount,
  getSocialPosts,
} from "@web/app/admin/queries/social";

export const metadata = {
  title: "Social Media",
  robots: { index: false, follow: false },
};

export default async function SocialMediaPage() {
  const [posts, instagram] = await Promise.all([
    getSocialPosts(),
    getInstagramAccount(),
  ]);
  return <SocialLibrary posts={posts} instagram={instagram} />;
}
