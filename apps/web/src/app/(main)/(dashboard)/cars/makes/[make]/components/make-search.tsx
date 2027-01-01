"use client";

import { ComboBox, Input, ListBox } from "@heroui/react";

import { slugify } from "@motormetrics/utils/slugify";
import type { Make } from "@web/types";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import posthog from "posthog-js";
import type { Key } from "react";

interface MakeSearchProps {
  /** The make the page is about, shown as the current choice. */
  make: Make;
  makes: Make[];
}

export function MakeSearch({ make, makes }: MakeSearchProps) {
  const router = useRouter();

  const handleSelectionChange = (key: Key | null) => {
    if (key && key !== make) {
      posthog.capture("car_make_searched", { make: key as string });
      router.push(`/cars/makes/${slugify(key as string)}`);
    }
  };

  return (
    <ComboBox
      aria-label="Make"
      defaultValue={make}
      fullWidth
      onSelectionChange={handleSelectionChange}
    >
      <ComboBox.InputGroup>
        <Search
          aria-hidden
          className="pointer-events-none absolute top-1/2 left-3.5 z-10 size-4 -translate-y-1/2 text-muted"
        />
        <Input className="pl-10" placeholder="Search make" />
        <ComboBox.Trigger />
      </ComboBox.InputGroup>
      <ComboBox.Popover>
        <ListBox>
          {makes.map((make) => {
            return (
              <ListBox.Item key={make} id={make} textValue={make}>
                {make}
                <ListBox.ItemIndicator />
              </ListBox.Item>
            );
          })}
        </ListBox>
      </ComboBox.Popover>
    </ComboBox>
  );
}
