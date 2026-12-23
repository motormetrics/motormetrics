import { parseAsString } from "nuqs/server";

/**
 * The archive's search. Only the browser reads it: a server read would take
 * the list out of the prerendered page.
 */
export const blogSearchParams = {
  q: parseAsString.withDefault(""),
};
