import { Chip, cn } from "@heroui/react";
import {
  type Delivery,
  type Format,
  type Platform,
  platformLabels,
  type Status,
} from "@web/lib/social/types";
import {
  FaFacebook,
  FaInstagram,
  FaLinkedin,
  FaThreads,
  FaTiktok,
  FaXTwitter,
  FaYoutube,
} from "react-icons/fa6";

export const formatLabels: Record<Format, string> = {
  video: "Video",
  image: "Image",
  carousel: "Carousel",
  text: "Text",
};
export const statusLabels: Record<Status, string> = {
  draft: "Draft",
  in_review: "Needs review",
  approved: "Approved",
  changes_requested: "Changes requested",
};
const colours = {
  draft: "default",
  in_review: "warning",
  approved: "success",
  changes_requested: "danger",
} as const;
// What became of an approved version, shown in place of "Approved".
const deliveries = {
  queued: ["Queued for 8pm", "accent"],
  blocked: ["Older version live", "warning"],
  live: ["On Instagram", "success"],
  failed: ["Publish failed", "danger"],
  removed: ["Removed", "default"],
} as const;
export function StatusChip({
  status,
  delivery,
}: {
  status: Status;
  delivery?: Delivery | null;
}) {
  const [label, colour] = delivery
    ? deliveries[delivery]
    : [statusLabels[status], colours[status]];
  return (
    <Chip color={colour} size="sm" variant="soft">
      {label}
    </Chip>
  );
}

const icons = {
  instagram: [FaInstagram, "text-pink-600"],
  tiktok: [FaTiktok, "text-foreground"],
  youtube: [FaYoutube, "text-red-600"],
  x: [FaXTwitter, "text-foreground"],
  linkedin: [FaLinkedin, "text-blue-700 dark:text-blue-400"],
  threads: [FaThreads, "text-foreground"],
  facebook: [FaFacebook, "text-blue-600"],
} as const;
export function PlatformIcon({
  platform,
  className,
}: {
  platform: Platform;
  className?: string;
}) {
  const [Icon, colour] = icons[platform];
  return (
    <Icon
      aria-label={platformLabels[platform]}
      role="img"
      title={platformLabels[platform]}
      className={cn("size-5", colour, className)}
    />
  );
}
