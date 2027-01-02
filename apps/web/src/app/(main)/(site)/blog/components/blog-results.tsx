"use client";

import {
  BlogList,
  type BlogListProps,
} from "@web/app/(main)/(site)/blog/components/blog-list";
import { blogSearchParams } from "@web/app/(main)/(site)/blog/search-params";
import { useQueryState } from "nuqs";
import posthog from "posthog-js";
import { useEffect, useState } from "react";

/** How long typing has to stop before the server is asked for similar posts. */
const TYPING_PAUSE_MS = 500;

/** How long a search has to stand before it counts as one the reader meant. */
const SEARCH_SETTLED_MS = 1500;

interface SimilarPosts {
  ids: string[];
  query: string;
}

/**
 * The archive narrowed by `?q`.
 *
 * Titles and excerpts are matched in the browser, against the posts already on
 * the page. Only a search that matches none of them asks the server, for posts
 * with a similar meaning.
 */
export function BlogResults({
  categories,
  posts,
  trends,
}: Pick<BlogListProps, "categories" | "posts" | "trends">) {
  const [value] = useQueryState("q", blogSearchParams.q);
  const [similar, setSimilar] = useState<SimilarPosts>();
  const [settledQuery, setSettledQuery] = useState("");

  const query = value.trim();
  const needle = query.toLowerCase();
  const matches = needle
    ? posts.filter(
        ({ excerpt, title }) =>
          title.toLowerCase().includes(needle) ||
          excerpt?.toLowerCase().includes(needle),
      )
    : posts;
  const needsSimilar = needle !== "" && matches.length === 0;
  const similarIds = similar?.query === query ? similar.ids : undefined;
  const isSearching = needsSimilar && !similarIds;

  useEffect(() => {
    if (!isSearching) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/posts/similar?${new URLSearchParams({ q: query })}`,
          { signal: controller.signal },
        );
        if (!response.ok) {
          throw new Error(`Similar posts request failed: ${response.status}`);
        }
        setSimilar({ ids: (await response.json()) as string[], query });
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }
        console.error("[Blog] Failed to load similar posts:", error);
        setSimilar({ ids: [], query });
      }
    }, TYPING_PAUSE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [isSearching, query]);

  // The server ranks similar posts, so its order is kept.
  const results = needsSimilar
    ? (similarIds ?? []).flatMap(
        (id) => posts.find((post) => post.id === id) ?? [],
      )
    : matches;
  const resultCount = results.length;

  // Timed from the last keystroke, apart from the results, so waiting for
  // similar posts does not delay the event past the reader opening one.
  useEffect(() => {
    const timer = setTimeout(() => setSettledQuery(query), SEARCH_SETTLED_MS);

    return () => {
      clearTimeout(timer);
      setSettledQuery("");
    };
  }, [query]);

  useEffect(() => {
    if (!query || settledQuery !== query || isSearching) {
      return;
    }

    posthog.capture("blog_searched", {
      match: needsSimilar ? "similar" : "text",
      query,
      result_count: resultCount,
    });
  }, [isSearching, needsSimilar, query, resultCount, settledQuery]);

  return (
    <BlogList
      categories={categories}
      isSearching={isSearching}
      posts={results}
      query={query}
      trends={trends}
    />
  );
}
