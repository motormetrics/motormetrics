import { db } from "@motormetrics/database/client";
import { posts, type SelectPost } from "@motormetrics/database/schema";
import {
  and,
  cosineDistance,
  desc,
  eq,
  getColumns,
  gt,
  ilike,
  isNotNull,
  or,
  sql,
} from "drizzle-orm";
import { cacheLife, cacheTag } from "next/cache";

/**
 * A post as the site reads it. The embedding is more than half of a row's
 * bytes, and only similarity searches use it.
 */
export type PublishedPost = Omit<SelectPost, "embedding">;

const { embedding: _embedding, ...postColumns } = getColumns(posts);

export async function searchPosts(query: string): Promise<PublishedPost[]> {
  const pattern = `%${query}%`;

  const keywordResults = await db
    .select(postColumns)
    .from(posts)
    .where(
      and(
        isNotNull(posts.publishedAt),
        or(ilike(posts.title, pattern), ilike(posts.excerpt, pattern)),
      ),
    )
    .orderBy(desc(posts.publishedAt))
    .limit(20);

  if (keywordResults.length > 0) {
    return keywordResults;
  }

  try {
    const { generateQueryEmbedding } = await import(
      "@motormetrics/ai/embedding"
    );
    const embedding = await generateQueryEmbedding(query);

    const similarity = sql<number>`1 - (${cosineDistance(posts.embedding, embedding)})`;

    return db
      .select(postColumns)
      .from(posts)
      .where(
        and(
          isNotNull(posts.publishedAt),
          isNotNull(posts.embedding),
          gt(similarity, 0.3),
        ),
      )
      .orderBy(desc(similarity))
      .limit(20);
  } catch (error) {
    console.error(
      "[POST_SEARCH] Semantic search unavailable:",
      error instanceof Error ? error.message : String(error),
    );
    return keywordResults;
  }
}

export async function getAllPosts() {
  "use cache: remote";
  cacheLife("max");
  cacheTag("posts:list");

  return db.query.posts.findMany({
    columns: { embedding: false },
    where: { publishedAt: { isNotNull: true } },
    orderBy: { publishedAt: "desc" },
  });
}

export async function getPostBySlug(slug: string) {
  "use cache";
  cacheLife("max");
  cacheTag(`posts:slug:${slug}`);

  return db.query.posts.findFirst({
    columns: { embedding: false },
    where: { slug, publishedAt: { isNotNull: true } },
  });
}

export async function getPostsByIds(postIds: string[]) {
  "use cache";
  cacheLife("max");
  cacheTag("posts:list");

  if (postIds.length === 0) {
    return [];
  }

  return db.query.posts.findMany({
    columns: { embedding: false },
    where: { id: { in: postIds }, publishedAt: { isNotNull: true } },
    orderBy: { publishedAt: "desc" },
  });
}

export async function getPreviousPost(publishedAt: Date) {
  "use cache";
  cacheLife("max");
  cacheTag("posts:list");

  return db.query.posts.findFirst({
    columns: { embedding: false },
    where: {
      kind: "monthly",
      publishedAt: { isNotNull: true, lt: publishedAt },
    },
    orderBy: { publishedAt: "desc" },
  });
}

export async function getNextPost(publishedAt: Date) {
  "use cache";
  cacheLife("max");
  cacheTag("posts:list");

  return db.query.posts.findFirst({
    columns: { embedding: false },
    where: {
      kind: "monthly",
      publishedAt: { isNotNull: true, gt: publishedAt },
    },
    orderBy: { publishedAt: "asc" },
  });
}

/**
 * Check if a post already exists for a given month and data type.
 * Used by workflows to prevent duplicate post generation.
 */
export async function getExistingPostByMonth<T extends string>(
  month: string,
  dataType: T,
) {
  return db
    .select({ id: posts.id, title: posts.title, slug: posts.slug })
    .from(posts)
    .where(and(eq(posts.month, month), eq(posts.dataType, dataType)))
    .limit(1);
}
