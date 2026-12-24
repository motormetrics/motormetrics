"use client";

import {
  Button,
  Card,
  Description,
  Input,
  Label,
  TextArea,
  TextField,
} from "@heroui/react";
import { MediaEditor } from "@web/app/admin/(dashboard)/content/social/[id]/media-editor";
import { PlatformCaptions } from "@web/app/admin/(dashboard)/content/social/[id]/platform-captions";
import {
  timestamp,
  VersionHistory,
} from "@web/app/admin/(dashboard)/content/social/[id]/version-history";
import { StatusChip } from "@web/app/admin/(dashboard)/content/social/components/social-labels";
import {
  changePost,
  deletePost,
  publishInstagram,
  saveDraft,
  unpublishInstagram,
} from "@web/app/admin/actions/social";
import {
  deliveryState,
  liveVersion,
  type PostAction,
  publishesToInstagram,
  type SocialDetail,
  type SocialRevision,
} from "@web/lib/social/types";
import { formatMonthShortLabel } from "@web/utils/dates/format-month";
import { shiftMonth } from "@web/utils/dates/month-arithmetic";
import { ArrowLeft, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

function SourceFigures({
  source,
}: {
  source: NonNullable<SocialRevision["sourceData"]>;
}) {
  const [leader, second] = source.leaders;
  const figures = source.leaders.slice(0, 2);
  if (second) figures.push({ make: "Gap", count: leader.count - second.count });
  return (
    <Card className="gap-3">
      <div>
        <h2 className="font-semibold text-lg">Source figures</h2>
        <p className="text-muted text-sm">
          LTA registrations ·{" "}
          {formatMonthShortLabel(shiftMonth(source.month, -11))} –{" "}
          {formatMonthShortLabel(source.month)}
        </p>
      </div>
      <dl className="grid grid-cols-3 gap-3">
        {figures.map((item) => (
          <div key={item.make}>
            <dt className="text-muted text-sm">{item.make}</dt>
            <dd className="font-semibold text-xl tabular-nums sm:text-2xl">
              {item.count.toLocaleString("en-SG")}
            </dd>
          </div>
        ))}
      </dl>
      <details>
        <summary className="cursor-pointer text-accent text-sm">
          View top 10
        </summary>
        <ol className="pt-2 text-sm">
          {source.leaders.map((row) => (
            <li key={row.make} className="flex justify-between py-1">
              <span>{row.make}</span>
              <span className="tabular-nums">
                {row.count.toLocaleString("en-SG")}
              </span>
            </li>
          ))}
        </ol>
      </details>
    </Card>
  );
}

function RevisionEditor({
  post,
  revision,
  onSelect,
}: {
  post: SocialDetail;
  revision: SocialRevision;
  onSelect: (id: string | null) => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [draft, setDraft] = useState(revision);
  const [saved, setSaved] = useState(revision);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const lock = useRef(post.lockVersion);
  const current = revision.id === post.currentRevisionId;
  const active = current && !post.archivedAt;
  const editable = active && revision.status === "draft";
  // Outside a draft the page shows the saved version and there are no edits to
  // overwrite, so the lock follows the post: publishing moves it on.
  const shown = editable ? draft : revision;
  useEffect(() => {
    if (!editable) lock.current = post.lockVersion;
  }, [editable, post.lockVersion]);
  const dirty = draft !== saved;
  const busy = isPending || uploading || saving;
  const blocked = dirty || busy;
  const unsaved = dirty || saving || uploading || !!feedback?.trim();
  const latestFeedback = post.events.find(
    (event) =>
      event.revisionId === revision.id &&
      event.type === "review.changes_requested",
  );
  const save = useCallback(async () => {
    setSaving(true);
    try {
      const result = await saveDraft(post.id, lock.current, {
        title: draft.title,
        month: post.month,
        format: draft.format,
        captions: draft.captions,
        link: draft.link?.trim() || null,
        assets: draft.assets.map((asset) => ({
          assetId: asset.id,
          role: asset.role,
          altText: asset.altText,
        })),
      });
      if (!result.success) {
        setError(result.error);
        return;
      }
      lock.current = result.lockVersion;
      setError("");
      setSaved(draft);
    } catch {
      setError(
        "Could not save these changes. Check your connection and try again.",
      );
    } finally {
      setSaving(false);
    }
  }, [post.id, post.month, draft]);

  // Keep edits made during a save dirty and serialise the next write against
  // the lock returned from this one. Never silently rebase a stale editor.
  useEffect(() => {
    if (!editable || !dirty || busy || error || !draft.title.trim()) return;
    const timer = setTimeout(save, 900);
    return () => clearTimeout(timer);
  }, [editable, dirty, busy, error, save, draft.title]);
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    // Sidebar links use client navigation and do not trigger beforeunload.
    const beforeLink = (event: MouseEvent) => {
      if (
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const link =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.hasAttribute("download") ||
        link.target === "_blank" ||
        link.origin !== window.location.origin
      )
        return;
      if (!window.confirm("Leave with unsaved changes?"))
        event.preventDefault();
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", beforeLink, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", beforeLink, true);
    };
  }, [unsaved]);

  function change(values: Partial<SocialRevision>) {
    setDraft((previous) => ({ ...previous, ...values }));
    setError("");
  }

  const delivery = deliveryState(revision, post.events, active);
  const onInstagram = delivery === "live";
  const live = post.revisions.find(
    (item) => item.id === liveVersion(post.events),
  );
  // A Reel failure is settled once the Reel is live; a Story failure is not.
  const failure = post.events.find(
    (event) =>
      event.revisionId === revision.id &&
      event.type === "publish.failed" &&
      (delivery === "failed" || (onInstagram && event.stage === "story")),
  );
  const waiting = delivery === "queued" || delivery === "blocked";
  const retryable = active && delivery === "failed";
  const queueable = publishesToInstagram(revision);
  const publishable = active && !live && queueable && (waiting || retryable);
  // What approving this version leads to.
  const outcome = !queueable
    ? "it has to be posted by hand"
    : live
      ? `it joins the 8pm queue once version ${live.version} is removed from Instagram`
      : "it is published to Instagram from the 8pm queue";

  function publish() {
    if (blocked) return;
    startTransition(async () => {
      try {
        const result = await publishInstagram(post.id, revision.id);
        if (!result.success) {
          setError(result.error);
          router.refresh();
          return;
        }
        setError("");
        toast.success("Published to Instagram.", {
          action: result.permalink
            ? {
                label: "View",
                onClick: () => window.open(result.permalink ?? "", "_blank"),
              }
            : undefined,
        });
        router.refresh();
      } catch {
        setError("Could not publish to Instagram. Refresh and try again.");
      }
    });
  }

  function act(action: PostAction) {
    if (blocked) return;
    startTransition(async () => {
      try {
        const result = await changePost(post.id, lock.current, action, {
          revisionId: revision.id,
          comment: feedback ?? undefined,
        });
        if (!result.success) {
          setError(result.error);
          return;
        }
        lock.current = result.lockVersion;
        setError("");
        setFeedback(null);
        onSelect(null);
        toast.success(
          action === "approve"
            ? `Version approved: ${outcome}.`
            : "Post updated.",
        );
        router.refresh();
      } catch {
        setError("Could not update this post. Refresh and try again.");
      }
    });
  }

  function unpublish() {
    if (
      blocked ||
      !window.confirm(
        `Remove version ${revision.version} from Instagram? The Reel, and its Story if still up, are deleted on Instagram. This cannot be undone.`,
      )
    )
      return;
    startTransition(async () => {
      try {
        const result = await unpublishInstagram(post.id, revision.id);
        if (!result.success) {
          setError(result.error);
          return;
        }
        setError("");
        if (result.storyKept)
          toast.warning(
            "Reel removed from Instagram. The Story could not be removed; it expires within a day.",
          );
        else toast.success("Removed from Instagram.");
        router.refresh();
      } catch {
        setError("Could not remove this post from Instagram. Try again.");
      }
    });
  }

  function confirmAct(action: "discard" | "retry_publish") {
    const message =
      action === "discard"
        ? `Discard draft version ${revision.version}? The previous version becomes current again. This cannot be undone.`
        : "Put this version back in the 8pm queue?";
    if (!blocked && window.confirm(message)) act(action);
  }

  function remove() {
    if (
      blocked ||
      !window.confirm(
        `Delete "${revision.title}" and all its versions? This cannot be undone.${
          live ? " It is also deleted on Instagram." : ""
        }`,
      )
    )
      return;
    startTransition(async () => {
      try {
        const result = await deletePost(post.id, lock.current);
        if (!result.success) {
          setError(result.error);
          return;
        }
        toast.success("Post deleted");
        router.push("/admin/content/social");
      } catch {
        setError("Could not delete this post. Refresh and try again.");
      }
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <Link
        className="flex w-fit items-center gap-2 font-medium text-accent"
        href="/admin/content/social"
      >
        <ArrowLeft className="size-4" />
        Social Media
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="wrap-anywhere font-bold text-2xl tracking-tight sm:text-3xl">
              {revision.title}
            </h1>
            <StatusChip status={revision.status} delivery={delivery} />
            {post.archivedAt && <span className="text-muted">Archived</span>}
          </div>
          <p className="mt-1 text-muted text-sm">
            Version {revision.version} · Updated {timestamp(revision.updatedAt)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <VersionHistory
            post={post}
            selected={revision.id}
            disabled={blocked || unsaved}
            onSelect={onSelect}
          />
          <Button variant="danger-soft" isDisabled={busy} onPress={remove}>
            <Trash2 className="size-4" />
            Delete post
          </Button>
        </div>
      </div>
      <div
        className={
          shown.format === "text"
            ? "max-w-2xl space-y-5"
            : "grid items-start gap-5 lg:grid-cols-[minmax(0,4fr)_minmax(0,5fr)]"
        }
      >
        {shown.format !== "text" && (
          <MediaEditor
            format={shown.format}
            assets={shown.assets}
            editable={editable}
            busy={busy}
            onBusy={setUploading}
            onChange={(assets) => change({ assets })}
          />
        )}
        <div className="min-w-0 space-y-5">
          {editable && (
            <TextField
              value={draft.title}
              onChange={(title) => change({ title })}
              isRequired
              isDisabled={isPending}
            >
              <Label>Post title</Label>
              <Input maxLength={180} />
            </TextField>
          )}
          {editable && (
            <TextField
              value={draft.link ?? ""}
              onChange={(link) => change({ link })}
              isDisabled={isPending}
            >
              <Label>Page link</Label>
              <Input maxLength={500} placeholder="/coe" />
              <Description>
                The MotorMetrics page this post sends people to. Each platform
                gets its own tracked link below.
              </Description>
            </TextField>
          )}
          <PlatformCaptions
            link={shown.link?.trim() || null}
            campaign={shown.title}
            captions={shown.captions}
            onChange={(captions) => change({ captions })}
            editable={editable}
            busy={isPending || uploading}
          />
          {revision.sourceData && (
            <SourceFigures source={revision.sourceData} />
          )}
          {latestFeedback?.comment && (
            <Card>
              <strong>Requested changes</strong>
              <p className="wrap-anywhere whitespace-pre-wrap">
                {latestFeedback.comment}
              </p>
            </Card>
          )}
          {feedback !== null && (
            <TextField isRequired value={feedback} onChange={setFeedback}>
              <Label>What should change?</Label>
              <TextArea maxLength={2000} />
            </TextField>
          )}
          {error && (
            <div role="alert" className="text-danger text-sm">
              {error}
            </div>
          )}
          {failure && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 text-danger text-sm"
            >
              <span>
                {onInstagram
                  ? "The Reel is live, but its Story failed"
                  : "The 8pm publish failed"}
                {failure.comment ? `: ${failure.comment}` : "."}{" "}
                {onInstagram
                  ? "The Story cannot be sent again from here."
                  : retryable &&
                    "This version has left the queue. A retry checks first that it is not already on Instagram."}
              </span>
              {retryable && (
                <Button
                  size="sm"
                  variant="outline"
                  isDisabled={busy}
                  onPress={() => confirmAct("retry_publish")}
                >
                  Retry at 8pm
                </Button>
              )}
            </div>
          )}
          {delivery === "blocked" && live && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>Version {live.version} is still on Instagram.</span>
              <Button
                size="sm"
                variant="outline"
                isDisabled={busy}
                onPress={() => onSelect(live.id)}
              >
                View version {live.version}
              </Button>
            </div>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2">
            {editable && (
              <>
                <span role="status" className="mr-auto text-muted text-sm">
                  {saving ? "Saving…" : dirty ? "Unsaved changes" : "Saved"}
                </span>
                {revision.version > 1 && (
                  <Button
                    isDisabled={busy}
                    variant="ghost"
                    onPress={() => confirmAct("discard")}
                  >
                    Discard draft
                  </Button>
                )}
                {dirty && (
                  <Button
                    isDisabled={busy || !draft.title.trim()}
                    variant="outline"
                    onPress={save}
                  >
                    Save now
                  </Button>
                )}
                <Button isDisabled={blocked} onPress={() => act("submit")}>
                  Submit for review
                </Button>
              </>
            )}
            {!current && (
              <Button
                variant="outline"
                isDisabled={busy}
                onPress={() => onSelect(null)}
              >
                Back to current version
              </Button>
            )}
            {onInstagram && (
              <Button
                variant="danger-soft"
                isDisabled={busy}
                onPress={unpublish}
              >
                Remove from Instagram
              </Button>
            )}
            {post.archivedAt ? (
              <Button isDisabled={busy} onPress={() => act("unarchive")}>
                Unarchive
              </Button>
            ) : !current ? (
              <Button isDisabled={busy} onPress={() => act("restore")}>
                Restore as new draft
              </Button>
            ) : revision.status === "in_review" ? (
              feedback === null ? (
                <>
                  <Button
                    variant="outline"
                    isDisabled={busy}
                    onPress={() => setFeedback("")}
                  >
                    Request changes
                  </Button>
                  <Button isDisabled={busy} onPress={() => act("approve")}>
                    Approve version {revision.version}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    variant="ghost"
                    isDisabled={busy}
                    onPress={() => setFeedback(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    isDisabled={busy || !feedback.trim()}
                    onPress={() => act("request_changes")}
                  >
                    Send feedback
                  </Button>
                </>
              )
            ) : (
              !editable && (
                <>
                  <Button
                    variant={publishable ? "outline" : "primary"}
                    isDisabled={busy}
                    onPress={() => act("revise")}
                  >
                    Create new revision
                  </Button>
                  {publishable && (
                    <Button isDisabled={busy} onPress={publish}>
                      {isPending ? "Publishing…" : "Publish to Instagram"}
                    </Button>
                  )}
                </>
              )
            )}
          </div>
          {active && (!delivery || waiting) && (
            <p className="text-right text-muted text-sm">
              {revision.status === "in_review"
                ? `Once approved, ${outcome}.`
                : revision.status === "approved"
                  ? `Approved: ${outcome}.`
                  : "This version is private."}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

export function SocialEditor({ post }: { post: SocialDetail }) {
  const [selection, setSelection] = useState<string | null>(null);
  const revision = post.revisions.find(
    (item) => item.id === (selection ?? post.currentRevisionId),
  );
  if (!revision)
    return <p>Version unavailable. Reload to see the latest post.</p>;
  return (
    <RevisionEditor
      key={revision.id}
      post={post}
      revision={revision}
      onSelect={setSelection}
    />
  );
}
