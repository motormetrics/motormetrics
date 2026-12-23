import { BlogList } from "@web/app/(main)/(site)/blog/components/blog-list";
import { BlogResults } from "@web/app/(main)/(site)/blog/components/blog-results";
import { toPostSummary } from "@web/app/(main)/(site)/blog/components/post/utils";
import { getAllPosts } from "@web/queries/posts";
import { getPostTrends } from "@web/queries/posts/trends";
import { Suspense } from "react";

/**
 * Every published post, prerendered with the page. The full list is the
 * boundary's fallback, so it is what the static HTML holds. The browser reads
 * `?q` and swaps in the results, and no request renders the page on the server.
 */
export async function BlogArchive() {
  const published = await getAllPosts();
  const trends = await getPostTrends(published);
  const posts = published.map(toPostSummary);
  const categories = [
    ...new Set(posts.flatMap((post) => (post.dataType ? [post.dataType] : []))),
  ].sort((a, b) => a.localeCompare(b));

  return (
    <Suspense
      fallback={
        <BlogList
          categories={categories}
          posts={posts}
          query=""
          trends={trends}
        />
      }
    >
      <BlogResults categories={categories} posts={posts} trends={trends} />
    </Suspense>
  );
}
