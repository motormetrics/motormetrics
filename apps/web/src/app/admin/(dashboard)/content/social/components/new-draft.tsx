"use client";

import {
  Button,
  Drawer,
  Input,
  Label,
  TextArea,
  TextField,
} from "@heroui/react";
import { CheckboxButtonGroup } from "@heroui-pro/react";
import {
  formatLabels,
  PlatformIcon,
} from "@web/app/admin/(dashboard)/content/social/components/social-labels";
import { createDraft } from "@web/app/admin/actions/social";
import { MEDIA_ACCEPT, validateMediaFile } from "@web/lib/social/media";
import { uploadMedia } from "@web/lib/social/media-client";
import {
  type DraftInput,
  type Format,
  formats,
  platformLabels,
  platforms,
} from "@web/lib/social/types";
import { LockKeyhole, Plus, Upload, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";

function DraftForm({
  close,
  onBusy,
}: {
  close: () => void;
  onBusy: (busy: boolean) => void;
}) {
  const router = useRouter();
  const [format, setFormat] = useState<Format>("video");
  const [month, setMonth] = useState("");
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [chosen, setChosen] = useState<string[]>(["instagram"]);
  const [files, setFiles] = useState<File[]>([]);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState("");
  const uploaded = useRef(new Map<File, string>());
  const input = useRef<HTMLInputElement>(null);
  const busy = !!progress;

  function pick(selected: File[]) {
    setError("");
    if (selected.length > 20) {
      setError("Choose up to 20 slides.");
      return;
    }
    for (const file of selected) {
      const message = validateMediaFile(file);
      if (message) {
        setError(message);
        return;
      }
      if (file.type.startsWith("video/") !== (format === "video")) {
        setError("Select media matching the format.");
        return;
      }
    }
    setFiles(selected);
  }

  async function submit() {
    if (busy) return;
    setError("");
    onBusy(true);
    setProgress("Creating…");
    try {
      const assets: DraftInput["assets"] = [];
      for (const [index, file] of files.entries()) {
        setProgress(`Uploading ${index + 1} of ${files.length}…`);
        const assetId =
          uploaded.current.get(file) ?? (await uploadMedia(file)).id;
        uploaded.current.set(file, assetId);
        assets.push({
          assetId,
          role: format === "carousel" ? "slide" : "primary",
        });
      }
      setProgress("Creating…");
      const result = await createDraft({
        title,
        format,
        month: month || null,
        assets,
        captions: Object.fromEntries(
          chosen.map((key) => [key, { body: caption }]),
        ),
      });
      if (!result.success) {
        setError(result.error);
        return;
      }
      close();
      router.push(`/admin/content/social/${result.id}`);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not create draft. Try again.",
      );
    } finally {
      setProgress("");
      onBusy(false);
    }
  }
  return (
    <Drawer.Dialog className="w-full max-w-xl">
      <Drawer.Header>
        <Drawer.Heading>New draft</Drawer.Heading>
        <p className="text-muted text-sm">
          Start with a video, image, carousel or text.
        </p>
        <Drawer.CloseTrigger isDisabled={busy} />
      </Drawer.Header>
      <Drawer.Body className="flex flex-col gap-5">
        <TextField
          isRequired
          isDisabled={busy}
          value={title}
          onChange={setTitle}
        >
          <Label>Post title</Label>
          <Input maxLength={180} placeholder="Name this post" />
        </TextField>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="flex flex-col gap-2 font-medium text-sm">
            Format
            <select
              disabled={busy}
              className="rounded-xl bg-default px-3 py-2 text-foreground"
              value={format}
              onChange={(event) => {
                setFormat(event.target.value as Format);
                setFiles([]);
                setError("");
              }}
            >
              {formats.map((key) => (
                <option key={key} value={key}>
                  {formatLabels[key]}
                </option>
              ))}
            </select>
          </label>
          <TextField isDisabled={busy} value={month} onChange={setMonth}>
            <Label>Registration month</Label>
            <Input type="month" />
            <span className="text-muted text-xs">
              Optional · links 12-month figures
            </span>
          </TextField>
        </div>
        {format !== "text" && (
          <div className="space-y-2">
            <p className="font-medium text-sm">Media</p>
            <input
              hidden
              ref={input}
              type="file"
              aria-label="Choose media"
              accept={
                format === "video"
                  ? "video/mp4"
                  : MEDIA_ACCEPT.split(",")
                      .filter((type) => type.startsWith("image/"))
                      .join(",")
              }
              multiple={format === "carousel"}
              onChange={(event) => {
                pick(Array.from(event.currentTarget.files ?? []));
                event.currentTarget.value = "";
              }}
            />
            {files.map((file) => (
              <div
                key={`${file.name}-${file.size}-${file.lastModified}`}
                className="flex items-center gap-2 rounded-lg bg-default px-3 py-2 text-sm"
              >
                <span className="flex-1 truncate">{file.name}</span>
                <span className="text-muted">
                  {(file.size / 1e6).toFixed(1)} MB
                </span>
                <Button
                  isIconOnly
                  size="sm"
                  variant="ghost"
                  isDisabled={busy}
                  aria-label={`Remove ${file.name}`}
                  onPress={() =>
                    setFiles(files.filter((item) => item !== file))
                  }
                >
                  <X className="size-4" />
                </Button>
              </div>
            ))}
            <Button
              variant="secondary"
              isDisabled={busy}
              onPress={() => input.current?.click()}
            >
              <Upload className="size-4" />
              {files.length ? "Replace" : "Choose media"}
            </Button>
            <p className="text-muted text-xs">
              {format === "video"
                ? "MP4 up to 250 MiB"
                : "PNG, JPEG or WebP up to 20 MiB each"}
            </p>
          </div>
        )}
        <CheckboxButtonGroup
          aria-label="Platforms"
          isDisabled={busy}
          value={chosen}
          onChange={setChosen}
        >
          <Label>Platforms</Label>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {platforms.map((key) => (
              <CheckboxButtonGroup.Item
                key={key}
                value={key}
                aria-label={platformLabels[key]}
                className="w-full items-center gap-2 px-1 py-3 text-xs sm:text-sm"
              >
                <CheckboxButtonGroup.Indicator className="end-1 top-1" />
                <PlatformIcon platform={key} className="size-4" />
                <span>{platformLabels[key]}</span>
              </CheckboxButtonGroup.Item>
            ))}
          </div>
        </CheckboxButtonGroup>
        <TextField value={caption} onChange={setCaption} isDisabled={busy}>
          <Label>Starting caption</Label>
          <TextArea
            rows={5}
            maxLength={10000}
            placeholder="Write a caption for all selected platforms…"
          />
          <span className="text-muted text-xs">
            You can edit each caption separately.
          </span>
        </TextField>
        {error && (
          <p role="alert" className="text-danger text-sm">
            {error}
          </p>
        )}
      </Drawer.Body>
      <Drawer.Footer className="flex flex-wrap items-center gap-2">
        <span className="mr-auto hidden items-center gap-1 text-muted text-xs sm:flex">
          <LockKeyhole className="size-4" />
          Private draft
        </span>
        <Button variant="ghost" isDisabled={busy} onPress={close}>
          Cancel
        </Button>
        <Button
          isDisabled={busy || !chosen.length || !title.trim()}
          onPress={submit}
        >
          {progress || "Create draft"}
        </Button>
      </Drawer.Footer>
    </Drawer.Dialog>
  );
}

export function NewDraft() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <Drawer
      isOpen={open}
      onOpenChange={(next) => {
        if (!busy) setOpen(next);
      }}
    >
      <Button>
        <Plus className="size-4" />
        New draft
      </Button>
      <Drawer.Backdrop isDismissable={!busy}>
        <Drawer.Content placement="right">
          <DraftForm close={() => setOpen(false)} onBusy={setBusy} />
        </Drawer.Content>
      </Drawer.Backdrop>
    </Drawer>
  );
}
