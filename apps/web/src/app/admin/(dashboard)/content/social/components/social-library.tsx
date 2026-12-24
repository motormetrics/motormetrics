"use client";

import {
  Button,
  Card,
  Dropdown,
  ListBox,
  SearchField,
  Select,
  Tabs,
  Typography,
} from "@heroui/react";
import { buttonVariants } from "@heroui/styles";
import { DataGrid, type DataGridColumn, ListView } from "@heroui-pro/react";
import { NewDraft } from "@web/app/admin/(dashboard)/content/social/components/new-draft";
import {
  formatLabels,
  PlatformIcon,
  StatusChip,
  statusLabels,
} from "@web/app/admin/(dashboard)/content/social/components/social-labels";
import {
  changePost,
  cleanUpMedia,
  deletePost,
  disconnectInstagram,
} from "@web/app/admin/actions/social";
import { platformLabels, type SocialRow } from "@web/lib/social/types";
import { formatMonthShortLabel } from "@web/utils/dates/format-month";
import {
  Archive,
  ArchiveRestore,
  Copy,
  FileText,
  Film,
  Image as ImageIcon,
  Images,
  MoreHorizontal,
  Share2,
  Trash2,
  Unplug,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

const dateFormat = new Intl.DateTimeFormat("en-SG", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Singapore",
});
const tabs = {
  all: "All",
  in_review: statusLabels.in_review,
  draft: "Drafts",
  changes_requested: statusLabels.changes_requested,
  approved: "Approved",
  archived: "Archived",
};
const formatIcons = {
  video: Film,
  image: ImageIcon,
  carousel: Images,
  text: FileText,
};

function PostLink({
  post,
  showStatus = false,
}: {
  post: SocialRow;
  showStatus?: boolean;
}) {
  const preview = post.thumbnail;
  const FormatIcon = formatIcons[post.format];
  const seconds = preview?.durationMs
    ? Math.round(preview.durationMs / 1000)
    : 0;
  const detail =
    post.format === "carousel"
      ? `${post.mediaCount} slides`
      : seconds
        ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
        : post.month && formatMonthShortLabel(post.month);
  return (
    <Link
      href={`/admin/content/social/${post.id}`}
      className="flex min-w-0 items-center gap-3 py-1 hover:underline"
    >
      <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-border bg-surface-secondary text-muted sm:w-18">
        {preview?.kind === "image" ? (
          <Image
            src={`/api/admin/social/media/${preview.id}`}
            alt=""
            unoptimized
            width={72}
            height={56}
            className="size-full object-cover"
          />
        ) : preview?.kind === "video" ? (
          <video
            muted
            preload="metadata"
            src={`/api/admin/social/media/${preview.id}#t=0.1`}
            className="size-full object-cover"
          />
        ) : (
          <FormatIcon className="size-5" />
        )}
      </span>
      <span className="flex min-w-0 flex-col">
        <span className="wrap-anywhere line-clamp-2 font-semibold">
          {post.title}
        </span>
        <span className="text-muted text-sm">
          {formatLabels[post.format]}
          {detail && ` · ${detail}`}
        </span>
        {showStatus && (
          <span className="mt-1">
            <StatusChip status={post.status} delivery={post.delivery} />
          </span>
        )}
      </span>
    </Link>
  );
}

function PostMenu({ post }: { post: SocialRow }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  function act(action: "archive" | "unarchive" | "duplicate" | "delete") {
    if (
      action === "delete" &&
      !window.confirm(
        `Delete "${post.title}" and all its versions? Anything on Instagram is deleted there too. This cannot be undone.`,
      )
    )
      return;
    startTransition(async () => {
      try {
        const result =
          action === "delete"
            ? await deletePost(post.id, post.lockVersion)
            : await changePost(post.id, post.lockVersion, action);
        if (!result.success) {
          toast.error(result.error);
          return;
        }
        if (action === "duplicate")
          router.push(`/admin/content/social/${result.id}`);
        else
          toast.success(
            action === "archive"
              ? "Post archived"
              : action === "delete"
                ? "Post deleted"
                : "Post restored",
          );
      } catch {
        toast.error("Could not update the post. Please try again.");
      } finally {
        router.refresh();
      }
    });
  }
  return (
    <Dropdown>
      <Button
        isPending={isPending}
        isDisabled={isPending}
        isIconOnly
        size="sm"
        variant="ghost"
        aria-label={`Actions for ${post.title}`}
      >
        <MoreHorizontal className="size-5" />
      </Button>
      <Dropdown.Popover placement="bottom end">
        <Dropdown.Menu aria-label="Post actions">
          {post.archivedAt ? (
            <>
              <Dropdown.Item
                textValue="Unarchive"
                onAction={() => act("unarchive")}
              >
                <ArchiveRestore className="size-4" />
                Unarchive
              </Dropdown.Item>
              <Dropdown.Item
                textValue="Delete"
                variant="danger"
                onAction={() => act("delete")}
              >
                <Trash2 className="size-4" />
                Delete
              </Dropdown.Item>
            </>
          ) : (
            <>
              <Dropdown.Item
                textValue="Duplicate"
                onAction={() => act("duplicate")}
              >
                <Copy className="size-4" />
                Duplicate
              </Dropdown.Item>
              <Dropdown.Item
                textValue="Archive"
                onAction={() => act("archive")}
              >
                <Archive className="size-4" />
                Archive
              </Dropdown.Item>
              <Dropdown.Item
                textValue="Delete"
                variant="danger"
                onAction={() => act("delete")}
              >
                <Trash2 className="size-4" />
                Delete
              </Dropdown.Item>
            </>
          )}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

const megabytes = new Intl.NumberFormat("en-SG", {
  maximumFractionDigits: 1,
});

function LibraryMenu({ instagram }: { instagram: string | null }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  function cleanUp() {
    startTransition(async () => {
      try {
        const preview = await cleanUpMedia(false);
        if (!preview.success) {
          toast.error(preview.error);
          return;
        }
        if (preview.count === 0) {
          toast.success("No unused media to clean up.");
          return;
        }
        if (
          !window.confirm(
            `Delete ${preview.count} unused media ${
              preview.count === 1 ? "file" : "files"
            } (${megabytes.format(preview.sizeBytes / 1_000_000)} MB)? No post uses them. This cannot be undone.`,
          )
        )
          return;
        const result = await cleanUpMedia(true);
        if (!result.success) toast.error(result.error);
        else
          toast.success(
            `Deleted ${result.count} media ${result.count === 1 ? "file" : "files"}.`,
          );
      } catch {
        toast.error("Could not clean up media. Please try again.");
      }
    });
  }
  function disconnect() {
    if (
      !window.confirm(
        `Disconnect @${instagram}? Posts in the 8pm queue wait until Instagram is connected again.`,
      )
    )
      return;
    startTransition(async () => {
      try {
        const result = await disconnectInstagram();
        if (!result.success) {
          toast.error(result.error);
          return;
        }
        toast.success("Instagram disconnected");
        router.refresh();
      } catch {
        toast.error("Could not disconnect Instagram. Please try again.");
      }
    });
  }
  return (
    <Dropdown>
      <Button
        isPending={isPending}
        isDisabled={isPending}
        isIconOnly
        variant="ghost"
        aria-label="More social media actions"
      >
        <MoreHorizontal className="size-5" />
      </Button>
      <Dropdown.Popover placement="bottom end">
        <Dropdown.Menu aria-label="Social media actions">
          <Dropdown.Item textValue="Clean up unused media" onAction={cleanUp}>
            <Trash2 className="size-4" />
            Clean up unused media
          </Dropdown.Item>
          {instagram ? (
            <Dropdown.Item
              textValue="Disconnect Instagram"
              variant="danger"
              onAction={disconnect}
            >
              <Unplug className="size-4" />
              Disconnect Instagram
            </Dropdown.Item>
          ) : null}
        </Dropdown.Menu>
      </Dropdown.Popover>
    </Dropdown>
  );
}

const columns: DataGridColumn<SocialRow>[] = [
  {
    id: "title",
    header: "Post",
    isRowHeader: true,
    minWidth: 252,
    accessorKey: "title",
    allowsSorting: true,
    cell: (post) => <PostLink post={post} />,
  },
  {
    id: "platforms",
    header: "Platforms",
    width: 148,
    cell: (post) => (
      <div className="flex flex-wrap gap-2">
        {post.platforms.map((platform) => (
          <PlatformIcon platform={platform} key={platform} />
        ))}
      </div>
    ),
  },
  {
    id: "status",
    header: "Status",
    width: 162,
    cell: (post) => (
      <StatusChip status={post.status} delivery={post.delivery} />
    ),
  },
  {
    id: "updatedAt",
    header: "Updated",
    width: 142,
    allowsSorting: true,
    accessorKey: "updatedAt",
    sortFn: (left, right) =>
      Date.parse(left.updatedAt) - Date.parse(right.updatedAt),
    cell: (post) => (
      <time dateTime={post.updatedAt}>
        {dateFormat.format(new Date(post.updatedAt))}
      </time>
    ),
  },
  {
    id: "actions",
    header: <span className="sr-only">Actions</span>,
    align: "end",
    width: 62,
    cell: (post) => <PostMenu post={post} />,
  },
];

function LibraryFilter({
  label,
  labels,
  value,
  onChange,
}: {
  label: string;
  labels: Record<string, string>;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <Select
      aria-label={label}
      value={value}
      onChange={(key) => onChange(String(key))}
      className="w-full sm:w-44"
    >
      <Select.Trigger>
        <Select.Value />
        <Select.Indicator />
      </Select.Trigger>
      <Select.Popover>
        <ListBox>
          {Object.entries({ all: label, ...labels }).map(([id, name]) => (
            <ListBox.Item key={id} id={id} textValue={name}>
              {name}
              <ListBox.ItemIndicator />
            </ListBox.Item>
          ))}
        </ListBox>
      </Select.Popover>
    </Select>
  );
}

export function SocialLibrary({
  posts,
  instagram,
}: {
  posts: SocialRow[];
  instagram: string | null;
}) {
  const [tab, setTab] = useState("all");
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState("all");
  const [format, setFormat] = useState("all");
  const needle = query.trim().toLowerCase();
  const matches = posts.filter(
    (post) =>
      (format === "all" || post.format === format) &&
      (platform === "all" ||
        post.platforms.some((name) => name === platform)) &&
      [post.title, post.month].some((field) =>
        field?.toLowerCase().includes(needle),
      ),
  );
  const inTab = (key: string) =>
    matches.filter((post) =>
      post.archivedAt
        ? key === "archived"
        : key === "all" || post.status === key,
    );
  const waiting = posts.filter((post) => post.delivery === "queued").length;
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1">
        <div className="flex items-center gap-3">
          <Share2 className="hidden size-6 shrink-0 sm:block" aria-hidden />
          <Typography.Heading level={1} className="text-2xl sm:text-3xl">
            Social Media
          </Typography.Heading>
        </div>
        <div className="flex items-center gap-2">
          {instagram ? (
            <Typography.Paragraph className="text-sm" color="muted">
              @{instagram}
            </Typography.Paragraph>
          ) : (
            // A plain anchor: the connect route redirects to Meta, so it
            // must be a full navigation, not a client-side route change.
            <a
              href="/api/admin/social/instagram/connect"
              className={buttonVariants({ variant: "secondary" })}
            >
              Connect Instagram
            </a>
          )}
          <NewDraft />
          <LibraryMenu instagram={instagram} />
        </div>
        <Typography.Paragraph
          className="col-span-2 text-sm sm:ml-9 sm:text-base"
          color="muted"
        >
          {!instagram && waiting > 0
            ? `${waiting} approved ${waiting === 1 ? "post is" : "posts are"} waiting. Connect Instagram to start the 8pm queue.`
            : "Manage drafts, review captions and approve content."}
        </Typography.Paragraph>
      </div>
      <Tabs selectedKey={tab} onSelectionChange={(key) => setTab(String(key))}>
        <Tabs.ListContainer className="overflow-x-auto">
          <Tabs.List
            aria-label="Post status"
            className="w-full min-w-max justify-start"
          >
            {Object.entries(tabs).map(([key, label]) => (
              <Tabs.Tab
                key={key}
                id={key}
                className="gap-2 whitespace-nowrap px-3"
              >
                {label}
                <span className="rounded-full bg-foreground/5 px-2 text-xs tabular-nums">
                  {inTab(key).length}
                </span>
                <Tabs.Indicator />
              </Tabs.Tab>
            ))}
          </Tabs.List>
        </Tabs.ListContainer>
      </Tabs>
      <Card className="min-w-0 gap-4">
        <div className="grid grid-cols-2 gap-3 sm:flex sm:items-center">
          <SearchField
            aria-label="Search posts"
            value={query}
            onChange={setQuery}
            className="col-span-2 w-full sm:mr-auto sm:max-w-sm"
          >
            <SearchField.Group>
              <SearchField.SearchIcon />
              <SearchField.Input
                className="w-full"
                placeholder="Search posts…"
              />
              <SearchField.ClearButton />
            </SearchField.Group>
          </SearchField>
          <LibraryFilter
            label="All platforms"
            labels={platformLabels}
            value={platform}
            onChange={setPlatform}
          />
          <LibraryFilter
            label="All formats"
            labels={formatLabels}
            value={format}
            onChange={setFormat}
          />
        </div>
        <ListView
          aria-label="Social posts"
          className="xl:hidden"
          renderEmptyState={() => (
            <p className="py-6 text-muted text-sm">
              {posts.length
                ? "No posts match these filters."
                : "Create your first private draft to start the library."}
            </p>
          )}
        >
          {inTab(tab).map((post) => (
            <ListView.Item key={post.id} id={post.id} textValue={post.title}>
              <ListView.ItemContent className="min-w-0">
                <PostLink post={post} showStatus />
              </ListView.ItemContent>
              <ListView.ItemAction>
                <PostMenu post={post} />
              </ListView.ItemAction>
            </ListView.Item>
          ))}
        </ListView>
        <div className="hidden xl:block">
          <DataGrid
            aria-label="Social posts"
            variant="secondary"
            contentClassName="min-w-3xl"
            columns={columns}
            data={inTab(tab)}
            getRowId={(post) => post.id}
            defaultSortDescriptor={{
              column: "updatedAt",
              direction: "descending",
            }}
            renderEmptyState={() => (
              <Typography.Paragraph className="p-8 text-center" color="muted">
                {!posts.length
                  ? "Create your first private draft to start the library."
                  : "No posts match these filters."}
              </Typography.Paragraph>
            )}
          />
        </div>
      </Card>
    </div>
  );
}
