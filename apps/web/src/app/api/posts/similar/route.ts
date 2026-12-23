import { getSimilarPostIds } from "@web/queries/posts";
import type { NextRequest } from "next/server";

/** Longer text says no more about a topic and only costs more to embed. */
const MAX_QUERY_LENGTH = 200;

/** Ids of the posts closest in meaning to `?q`, for the blog's search. */
export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams
    .get("q")
    ?.trim()
    .slice(0, MAX_QUERY_LENGTH);

  return Response.json(query ? await getSimilarPostIds(query) : []);
}
