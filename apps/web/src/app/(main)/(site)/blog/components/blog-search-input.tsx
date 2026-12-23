"use client";

import { SearchField } from "@heroui/react";
import { blogSearchParams } from "@web/app/(main)/(site)/blog/search-params";
import { useQueryState } from "nuqs";

export function BlogSearchInput() {
  const [query, setQuery] = useQueryState("q", blogSearchParams.q);

  return (
    <SearchField
      aria-label="Search blog posts"
      className="w-72 max-w-full"
      onChange={setQuery}
      value={query}
    >
      <SearchField.Group>
        <SearchField.SearchIcon />
        <SearchField.Input placeholder="Search posts" />
        <SearchField.ClearButton />
      </SearchField.Group>
    </SearchField>
  );
}
