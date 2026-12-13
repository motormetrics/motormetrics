import {
  Button,
  Card,
  Input,
  Label,
  TextField,
  Typography,
} from "@heroui/react";
import { MEDIA_ACCEPT, validateMediaFile } from "@web/lib/social/media";
import { uploadMedia } from "@web/lib/social/media-client";
import type { Format, SocialRevision } from "@web/lib/social/types";
import {
  ArrowDown,
  ArrowUp,
  Download,
  FileVideo,
  ImagePlus,
  Trash2,
  Upload,
} from "lucide-react";
import Image from "next/image";
import { useRef, useState } from "react";

type Assets = SocialRevision["assets"];
const mediaUrl = (id: string) => `/api/admin/social/media/${id}`;

function UploadButton({
  assetRole: role,
  video,
  disabled,
  label,
  onFiles,
}: {
  assetRole: Assets[number]["role"];
  video: boolean;
  disabled: boolean;
  label: string;
  onFiles: (files: File[], role: Assets[number]["role"]) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        hidden
        aria-label={label}
        multiple={role === "slide"}
        accept={
          video
            ? "video/mp4"
            : MEDIA_ACCEPT.split(",")
                .filter((type) => type.startsWith("image/"))
                .join(",")
        }
        onChange={(event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          if (files.length) onFiles(files, role);
        }}
      />
      <Button
        size="sm"
        variant="secondary"
        isDisabled={disabled}
        onPress={() => input.current?.click()}
      >
        <Upload className="size-4" />
        {label}
      </Button>
    </>
  );
}

export function MediaEditor({
  format,
  assets,
  editable,
  busy,
  onBusy,
  onChange,
}: {
  format: Format;
  assets: Assets;
  editable: boolean;
  busy: boolean;
  onBusy: (busy: boolean) => void;
  onChange: (assets: Assets) => void;
}) {
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const carousel = format === "carousel";
  const video = format === "video";
  const thumbnail = assets.find((asset) => asset.role === "thumbnail");
  const primary = assets.find((asset) => asset.role === "primary");
  async function upload(files: File[], role: Assets[number]["role"]) {
    if (busy || !editable) return;
    setError("");
    if (role === "slide" && assets.length + files.length > 20) {
      setError("Choose up to 20 slides in total.");
      return;
    }
    const needsVideo = video && role === "primary";
    for (const file of files) {
      const error = validateMediaFile(file);
      if (error) {
        setError(error);
        return;
      }
      if (file.type.startsWith("video/") !== needsVideo) {
        setError(
          needsVideo
            ? "Choose an MP4 video."
            : "Choose a PNG, JPEG or WebP image.",
        );
        return;
      }
    }
    onBusy(true);
    let next = assets;
    try {
      for (const [index, file] of files.entries()) {
        setProgress(`Uploading ${index + 1} of ${files.length}…`);
        const media = await uploadMedia(file);
        next = [
          ...next.filter((asset) => role === "slide" || asset.role !== role),
          { ...media, role },
        ];
        onChange(next);
      }
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Upload failed. Try again.",
      );
    } finally {
      setProgress("");
      onBusy(false);
    }
  }
  function move(index: number, offset: number) {
    const next = assets.slice();
    next.splice(index + offset, 0, ...next.splice(index, 1));
    onChange(next);
  }
  const EmptyIcon = video ? FileVideo : ImagePlus;
  return (
    <Card className="min-w-0">
      <Card.Content className="flex flex-col gap-4">
        {!assets.length && (
          <div className="flex min-h-56 flex-col items-center justify-center gap-3 rounded-xl bg-default p-6 text-center">
            <EmptyIcon className="size-10 text-muted" />
            <Typography.Paragraph size="sm" color="muted">
              {video
                ? "MP4 up to 250 MiB"
                : carousel
                  ? "2 to 20 slides · PNG, JPEG or WebP up to 20 MiB each"
                  : "PNG, JPEG or WebP up to 20 MiB"}
            </Typography.Paragraph>
          </div>
        )}
        {assets.map((asset, index) => (
          <div key={asset.id} className="space-y-2">
            {asset.kind === "video" ? (
              // biome-ignore lint/a11y/useMediaCaption: Private review of the original uploaded video, which may contain no speech.
              <video
                aria-label={asset.altText || asset.filename}
                controls
                preload="metadata"
                poster={thumbnail && mediaUrl(thumbnail.id)}
                src={mediaUrl(asset.id)}
                className="max-h-[64dvh] w-full rounded-lg bg-default"
              />
            ) : (
              <div
                className={
                  asset.role === "thumbnail"
                    ? "relative h-32 rounded-lg bg-default"
                    : "relative aspect-square max-h-[55dvh] w-full rounded-lg bg-default"
                }
              >
                <Image
                  unoptimized
                  fill
                  className="object-contain"
                  src={mediaUrl(asset.id)}
                  alt={asset.altText || asset.filename}
                />
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="min-w-20 flex-1 truncate" title={asset.filename}>
                {carousel
                  ? `${index + 1}. `
                  : asset.role === "thumbnail"
                    ? "Cover · "
                    : ""}
                {asset.filename}
              </span>
              <a
                className="flex items-center gap-1 text-accent"
                download
                href={`${mediaUrl(asset.id)}?download=1`}
                aria-label={`Download ${asset.filename}`}
              >
                <Download className="size-4" />
                Download
              </a>
              {editable && (
                <>
                  {carousel && (
                    <>
                      <Button
                        isIconOnly
                        size="sm"
                        variant="ghost"
                        aria-label={`Move slide ${index + 1} up`}
                        isDisabled={busy || !index}
                        onPress={() => move(index, -1)}
                      >
                        <ArrowUp className="size-4" />
                      </Button>
                      <Button
                        isIconOnly
                        size="sm"
                        variant="ghost"
                        aria-label={`Move slide ${index + 1} down`}
                        isDisabled={busy || index === assets.length - 1}
                        onPress={() => move(index, 1)}
                      >
                        <ArrowDown className="size-4" />
                      </Button>
                    </>
                  )}
                  <Button
                    isIconOnly
                    size="sm"
                    variant="ghost"
                    aria-label={`Remove ${asset.filename}`}
                    isDisabled={busy}
                    onPress={() =>
                      onChange(assets.filter((item) => item.id !== asset.id))
                    }
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </>
              )}
            </div>
            {editable ? (
              <TextField
                isDisabled={busy}
                value={asset.altText ?? ""}
                onChange={(altText) =>
                  onChange(
                    assets.map((item) =>
                      item.id === asset.id ? { ...item, altText } : item,
                    ),
                  )
                }
              >
                <Label>
                  Alt text{carousel ? ` for slide ${index + 1}` : ""}
                </Label>
                <Input maxLength={1000} />
              </TextField>
            ) : (
              asset.altText && (
                <Typography.Paragraph color="muted" size="sm">
                  {asset.altText}
                </Typography.Paragraph>
              )
            )}
          </div>
        ))}
        {editable && (
          <div className="flex flex-wrap justify-center gap-2">
            <UploadButton
              disabled={busy || (carousel && assets.length >= 20)}
              assetRole={carousel ? "slide" : "primary"}
              video={video}
              label={
                carousel
                  ? "Add slides"
                  : `${primary ? "Replace" : "Upload"} ${format}`
              }
              onFiles={upload}
            />
            {video && primary && (
              <UploadButton
                disabled={busy}
                assetRole="thumbnail"
                video={false}
                label={thumbnail ? "Replace cover" : "Add cover"}
                onFiles={upload}
              />
            )}
          </div>
        )}
        {progress && <div role="status">{progress}</div>}
        {error && (
          <div className="text-danger text-sm" role="alert">
            {error}
          </div>
        )}
      </Card.Content>
    </Card>
  );
}
