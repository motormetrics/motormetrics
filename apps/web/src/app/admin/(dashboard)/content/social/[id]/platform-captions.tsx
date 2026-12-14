import {
  Button,
  Card,
  Description,
  Input,
  Label,
  TextArea,
  TextField,
  Typography,
} from "@heroui/react";
import { Segment } from "@heroui-pro/react";
import { slugify } from "@motormetrics/utils/slugify";
import { PlatformIcon } from "@web/app/admin/(dashboard)/content/social/components/social-labels";
import { DOMAIN_NAME } from "@web/config";
import {
  type Captions,
  type Platform,
  platformLabels,
  platforms,
} from "@web/lib/social/types";
import { Copy, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

// Where each platform lets a link be clicked. Instagram and TikTok ignore
// links in captions, so the link has to go somewhere else.
const linkPlacement: Record<Platform, string> = {
  instagram: "Add it as a link sticker on a Story, or put it in the bio.",
  tiktok: "Put it in the bio. TikTok captions do not link.",
  youtube: "Put it in the description or a pinned comment.",
  x: "Post it as a reply to the post.",
  linkedin: "Post it as the first comment.",
  threads: "Put it in the post.",
  facebook: "Put it in the post.",
};

// Links always point at production, whichever deployment builds them.
export function trackedLink(
  path: string,
  platform: Platform,
  campaign: string,
) {
  const url = new URL(path, `https://${DOMAIN_NAME}`);
  url.searchParams.set("utm_source", platform);
  url.searchParams.set("utm_medium", "social");
  const name = slugify(campaign);
  if (name) url.searchParams.set("utm_campaign", name);
  return url.toString();
}

async function copyToClipboard(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error("Copy failed. Select the text and copy it manually.");
  }
}

export function PlatformCaptions({
  link,
  campaign,
  captions,
  onChange,
  editable,
  busy,
}: {
  link: string | null;
  campaign: string;
  captions: Captions;
  onChange: (captions: Captions) => void;
  editable: boolean;
  busy: boolean;
}) {
  const channels = platforms.filter((key) => captions[key]);
  const [selected, setSelected] = useState<Platform>(
    channels[0] ?? "instagram",
  );
  const platform = captions[selected] ? selected : channels[0];
  const current = captions[platform];
  const name = platformLabels[platform];
  const copyText = [current?.title, current?.body, current?.hashtags?.join(" ")]
    .filter(Boolean)
    .join("\n\n");
  const platformLink =
    link && platform ? trackedLink(link, platform, campaign) : null;
  return (
    <Card>
      <Card.Content className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Typography.Heading level={4}>Platform captions</Typography.Heading>
          {editable && channels.length < platforms.length && (
            <select
              disabled={busy}
              aria-label="Add platform"
              value=""
              onChange={(event) => {
                const next = platforms.find(
                  (key) => key === event.target.value,
                );
                if (!next) return;
                onChange({ ...captions, [next]: { body: "" } });
                setSelected(next);
              }}
              className="rounded-lg bg-default px-2 py-1 text-sm"
            >
              <option value="" disabled>
                Add platform
              </option>
              {platforms
                .filter((key) => !captions[key])
                .map((key) => (
                  <option value={key} key={key}>
                    {platformLabels[key]}
                  </option>
                ))}
            </select>
          )}
        </div>
        {current && (
          <>
            <div className="overflow-x-auto pb-1">
              <Segment
                aria-label="Platform"
                selectedKey={platform}
                onSelectionChange={(key) => {
                  const next = channels.find((channel) => channel === key);
                  if (next) setSelected(next);
                }}
              >
                {channels.map((key) => (
                  <Segment.Item
                    key={key}
                    id={key}
                    aria-label={platformLabels[key]}
                  >
                    <PlatformIcon platform={key} />
                    {platformLabels[key]}
                  </Segment.Item>
                ))}
              </Segment>
            </div>
            <div key={platform} className="space-y-3">
              {(editable || current.title) && (
                <TextField
                  isReadOnly={!editable || busy}
                  value={current.title ?? ""}
                  onChange={(title) =>
                    onChange({
                      ...captions,
                      [platform]: { ...current, title: title || undefined },
                    })
                  }
                >
                  <Label>{name} title</Label>
                  <Input maxLength={180} placeholder="Optional" />
                </TextField>
              )}
              <TextField
                isReadOnly={!editable || busy}
                value={current.body}
                onChange={(body) =>
                  onChange({ ...captions, [platform]: { ...current, body } })
                }
              >
                <Label>{name} caption</Label>
                <TextArea
                  rows={7}
                  maxLength={10000}
                  className="min-h-36 resize-y"
                />
              </TextField>
              {(editable || Boolean(current.hashtags?.length)) && (
                <TextField
                  isReadOnly={!editable || busy}
                  defaultValue={current.hashtags?.join(" ")}
                  onChange={(value) =>
                    onChange({
                      ...captions,
                      [platform]: {
                        ...current,
                        hashtags: value.split(/[\s,]+/).filter(Boolean),
                      },
                    })
                  }
                >
                  <Label>Hashtags</Label>
                  <Input placeholder="#MotorMetrics #SingaporeCars" />
                </TextField>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-muted text-xs">
                {copyText.length.toLocaleString("en-SG")} characters
              </span>
              <div className="flex gap-2">
                {editable && channels.length > 1 && (
                  <Button
                    aria-label={`Remove ${name}`}
                    isDisabled={busy}
                    size="sm"
                    variant="ghost"
                    isIconOnly
                    onPress={() => {
                      if (
                        copyText &&
                        !window.confirm(`Remove the ${name} caption?`)
                      )
                        return;
                      const next = { ...captions };
                      delete next[platform];
                      onChange(next);
                    }}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  isDisabled={!copyText}
                  onPress={() => copyToClipboard(copyText, "Caption copied.")}
                >
                  <Copy className="size-4" />
                  Copy caption
                </Button>
              </div>
            </div>
            {platformLink && (
              <div className="space-y-2">
                <TextField isReadOnly value={platformLink}>
                  <Label>{name} link</Label>
                  <Input />
                  <Description>{linkPlacement[platform]}</Description>
                </TextField>
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    variant="ghost"
                    onPress={() =>
                      copyToClipboard(platformLink, "Link copied.")
                    }
                  >
                    <Copy className="size-4" />
                    Copy link
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card.Content>
    </Card>
  );
}
