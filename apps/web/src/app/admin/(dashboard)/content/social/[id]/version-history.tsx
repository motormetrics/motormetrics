import { Button, Drawer, Typography } from "@heroui/react";
import { Timeline } from "@heroui-pro/react";
import { StatusChip } from "@web/app/admin/(dashboard)/content/social/components/social-labels";
import { deliveryState, type SocialDetail } from "@web/lib/social/types";
import { History } from "lucide-react";
import { useState } from "react";

const actions: Record<string, string> = {
  "post.created": "Created the draft",
  "draft.saved": "Saved changes",
  "review.submitted": "Submitted for review",
  "review.approved": "Approved",
  "review.changes_requested": "Requested changes",
  "revision.restored": "Restored a previous version",
  "revision.created": "Started a new draft",
  "post.archived": "Archived the post",
  "post.unarchived": "Unarchived the post",
  "post.duplicated": "Duplicated the post",
  "published.instagram": "Published the Instagram Reel",
  "published.instagram_story": "Published the Instagram Story",
  "publish.started": "Sent to Instagram",
  "publish.failed": "Scheduled publish failed",
  "publish.retried": "Put back in the 8pm queue",
  "revision.discarded": "Discarded a draft",
  "unpublished.instagram": "Removed the post from Instagram",
};

export function timestamp(iso: string) {
  return new Date(iso).toLocaleString("en-SG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Singapore",
  });
}

export function VersionHistory({
  post,
  selected,
  disabled,
  onSelect,
}: {
  post: SocialDetail;
  selected: string;
  disabled: boolean;
  onSelect: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Drawer isOpen={open} onOpenChange={setOpen}>
      <Button variant="outline" isDisabled={disabled}>
        <History className="size-4" />
        Version history
      </Button>
      <Drawer.Backdrop>
        <Drawer.Content placement="bottom">
          <Drawer.Dialog className="mx-auto max-h-[85dvh] max-w-xl">
            <Drawer.Handle />
            <Drawer.Header>
              <Drawer.Heading>Version history</Drawer.Heading>
              <Drawer.CloseTrigger />
            </Drawer.Header>
            <Drawer.Body>
              <Timeline>
                {post.revisions
                  .toSorted((left, right) => right.version - left.version)
                  .map((revision) => (
                    <Timeline.Item
                      key={revision.id}
                      status={revision.id === selected ? "current" : "default"}
                    >
                      <Timeline.Content className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <strong>Version {revision.version}</strong>
                          <StatusChip
                            status={revision.status}
                            delivery={deliveryState(
                              revision,
                              post.events,
                              revision.id === post.currentRevisionId &&
                                !post.archivedAt,
                            )}
                          />
                          {revision.id === post.currentRevisionId && (
                            <span className="text-muted text-xs">Current</span>
                          )}
                        </div>
                        <Typography.Paragraph size="sm" color="muted">
                          {timestamp(revision.updatedAt)}
                        </Typography.Paragraph>
                        <div className="break-words">{revision.title}</div>
                        {revision.id !== selected && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onPress={() => {
                              onSelect(revision.id);
                              setOpen(false);
                            }}
                          >
                            View version {revision.version}
                          </Button>
                        )}
                      </Timeline.Content>
                    </Timeline.Item>
                  ))}
              </Timeline>
              {post.events.length > 0 && (
                <details className="mt-4">
                  <summary className="cursor-pointer font-medium">
                    Activity
                  </summary>
                  <ol className="divide-y divide-border text-sm">
                    {post.events.map((event) => {
                      const version = post.revisions.find(
                        (revision) => revision.id === event.revisionId,
                      )?.version;
                      return (
                        <li key={event.id} className="py-3">
                          <div>
                            {actions[event.type] ?? event.type}
                            {version && ` · Version ${version}`}
                          </div>
                          <div className="text-muted">
                            {event.actor} · {timestamp(event.createdAt)}
                          </div>
                          {event.comment && (
                            <blockquote className="mt-2 whitespace-pre-wrap break-words">
                              {event.comment}
                            </blockquote>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </details>
              )}
            </Drawer.Body>
            <Drawer.Footer>
              <Typography.Paragraph color="muted" size="sm">
                Restoring a version creates a new draft.
              </Typography.Paragraph>
            </Drawer.Footer>
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>
    </Drawer>
  );
}
