import { Chip, cn } from "@heroui/react";
import {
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
export function StatusChip({ status }: { status: Status }) {
  return (
    <Chip color={colours[status]} size="sm" variant="soft">
      {statusLabels[status]}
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
