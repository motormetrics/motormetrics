
<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- HEROUI-REACT-AGENTS-MD-START -->
**HeroUI React v3 — what you remember is wrong for this project. Look it up, never write it from memory.**

The generated docs index that used to sit here was ~28k characters of filenames and has been
removed; it duplicated what the MCP servers already serve on demand. Use, in order:

1. The `heroui-pro` MCP server (`list_components`, `get_component_docs`, `get_theme_variables`).
   It covers both `@heroui/react` (OSS) and `@heroui-pro/react` (Pro).
2. If MCP is unreachable, regenerate a local snapshot:
   `npx heroui-cli@latest agents-md --react --output AGENTS.md`
   It writes into this marker block and lands docs in `./.heroui-docs/react` (gitignored,
   absent on a fresh clone).
<!-- HEROUI-REACT-AGENTS-MD-END -->

# Web Application

## Architecture Overview

### Component Co-location Strategy

Route-specific components, actions, queries and utils live in plainly-named folders alongside their consuming route
(`components/`, `actions/`, `queries/`, `utils/` — no underscore prefix). Folders without a `page.tsx` are not treated
as routes by the App Router.

Blog actions are **mutations only** (view incrementing, tag updates); blog reads live in `queries/posts`.

**Keep centralised when:**

- Component used by 3+ different routes
- Part of the design system (HeroUI components, tokens in `src/app/globals.css`)
- Shared business logic (`queries/`, `lib/`) or actions used across multiple routes
- Generic utilities (`components/shared/`)

**Co-locate when:** the component, action or utility is used by a single route or feature area.

**Imports**: always use the `@web/*` path alias, never relative paths, including for co-located code.

### Data Architecture

**Cache Components** (Next.js 16): data-fetching queries use `"use cache"` or `"use cache: remote"` with
`cacheLife("max")` and granular cache tags (e.g. `cars:month:2024-01`, `coe:period:12m`). "max" is Next.js's
built-in profile.

**When to use `"use cache: remote"`**: for every query a component calls after reading `searchParams`, and for the
queries that one calls. Plain `"use cache"` prerenders into the static shell, but at request time it is in-memory per
instance, so a fresh function instance queries Neon again. Neon sleeps only after five idle minutes, so one uncached
query per request on a crawled route keeps it awake all day. `"use cache: remote"` is shared through Vercel's Runtime
Cache until the next deployment or `revalidateTag()`.

- Nested queries matter because a remote entry stores whatever they return, for every instance. The in-memory cache
  tracks revalidated tags per process, so a nested in-memory query can put last month's figures into a fresh entry.
- Queries that only the static shell reads, and functions that only reshape a remote query (`getMakeFromSlug`), stay on
  plain `"use cache"`.
- The Runtime Cache limit is 2 MB per item and a larger one is not stored. Keep entries well under it: group in SQL, or
  split the query as `queries/ev-charging/snapshot.ts` does.
- Workflows must not use a remotely cached query to pick the month they revalidate: it still holds the month before the
  ingest. Use the `periods` that `update()` returns, or the uncached `getCOELatestRecord()`.
- Do not cache a fallback for a failed read inside a remote entry, or every visitor gets the fallback until the tag is
  revalidated. `loadMakeRows` joins the logos outside its cached totals for this reason.
- Check free text from the URL against known values before passing it to a remote query. Each distinct argument is a
  lasting shared entry, so junk values would fill the cache.
- When URL values pick slices of one table, cache the table once and cut the slices from it, as
  `queries/cars/makes/period-totals.ts` does. Entries keyed only by the URL value cost one Neon query each after every
  deployment.
- `/cars/deregistrations` and `/coe/pqp` still make plain `"use cache"` reads at request time.

**Why "max" (30-day stale/revalidate, 1-year expire)**: data updates monthly, so this yields ~2 regenerations/month
(1 automatic + 1 on-demand) versus ~30 with daily checks — roughly **15x less** Vercel Fluid Compute. Do not shorten
these without a reason; the cost is CPU, not staleness.

**Revalidation gotcha**: in Next.js 16 `revalidateTag()` requires a second argument naming the cache profile. Omitting
it does not give stale-while-revalidate semantics. Only the interim COE workflow passes `{ expire: 0 }`, because open
pages refresh straight after it runs.

**Keep a page on one release**: `"max"` serves each stale entry once more while it refreshes, so two remote entries read
by the same page can be a release apart and put a new month's label over older rows. Two ways to prevent it:

- **Key by release** (the default): pass the latest month, which `getMonthOrLatest()` returns, to every query shown under
  a month label, and limit the rows to it. A new month is then a new key, and an older key stays consistent. Pass the
  latest month rather than the selected one, or every `?month=` gets its own entry. The charging prices use the batch
  time the same way.
- **One entry**: read both inside one `"use cache: remote"` function, as `getPremiumExercises` does; stale nested entries
  are rebuilt with it. Use this only when nothing else in the request reads the nested queries directly. Otherwise
  Next.js gives the nested read the stale copy the request already holds, and the new entry keeps it until the next
  release.

```typescript
import {revalidateTag} from "next/cache";

revalidateTag("cars:month:2024-01", "max");
```

Trigger this when new monthly data arrives, so only affected caches regenerate.

### Component Patterns

- **UI**: HeroUI v3 from `@heroui/react`, using compound component patterns
- **Charts**: HeroUI Pro charts and `KPI` from their subpaths (`@heroui-pro/react/area-chart`, `@heroui-pro/react/kpi`, …); everything else from `@heroui-pro/react` — do not add local chart wrappers
- **Maps**: HeroUI Pro `Map` from `@heroui-pro/react/map`. Turbopack cannot serve MapLibre's worker,
  so `scripts/copy-maplibre-worker.mjs` copies it and its shared chunk from `maplibre-gl/dist` into
  the gitignored `public/maplibre/`. The `predev` and `prebuild` hooks run it, and `vercel-build`
  goes through `pnpm build` so deploys are covered
- **Customisation**: HeroUI v3 CSS variables and local web tokens, to match Singapore car market branding

### Component Naming Conventions

Domain + role, in PascalCase (`TrendChart`, `HeroPost`, `MetricCard`); `.` notation for subparts
(`HeroPost.Image`). No `Container`/`Wrapper`/`Component` suffixes and no layout-describing names (`LeftSidebar`).
Files are kebab-case matching the component (`TrendChart` → `trend-chart.tsx`).

See the `component-naming` skill for the full checklist.

### Animation Patterns

> **Note**: This app uses `motion` (the successor package); `framer-motion` has been
> removed. HeroUI v3 does not require it — it is kept for custom page and chart animations.
>
> Always render elements from `motion/react-client`:
>
> - **`import * as motion from "motion/react-client"`** — for every `motion.*` element, in server
>   and client components alike. A purely presentational file needs no `"use client"`.
> - **`import { useScroll } from "motion/react"`** / **`import type { Variants } from "motion/react"`**
>   — only for hooks and types, which `motion/react-client` does not export. A file using a hook
>   still needs `"use client"`. Never import `motion` itself from `motion/react`.
>
> Tests mock `motion/react-client` with the element map at the top level (`{ div: … }`), not
> nested under `motion`.

Shared variants live in `src/config/animations.ts`.

**Guidelines**:

- ✅ Use shared variants from `@web/config/animations` (centralised)
- ✅ Use `initial="hidden"` / `animate="visible"` for page entrance animations
- ✅ Use `whileInView="visible"` with `viewport={{ once: true }}` for scroll-triggered animations
- ❌ Avoid inline animation definitions

**When to use CSS vs Motion**:

| Use Case | Recommendation |
|----------|----------------|
| Scroll-triggered reveals | Motion (`whileInView`) |
| Entrance animations | Motion (`initial`/`animate`) |
| Staggered lists | Motion (`staggerChildren`) |
| Hover states | CSS (Tailwind `transition-*`) |
| Infinite loops | CSS keyframes |

### Typography System

Typography comes from HeroUI (`@heroui/react`). There is no local Typography module — the
one that used to live at `@web/components/typography` was deleted, along with its
`Typography.H1`–`H4` / `Typography.TextSm` API. Only three subcomponents are in use:
`Typography.Heading`, `Typography.Paragraph` and `Typography.Code`.

**Enforcement Rules**:

- ✅ Use `Typography.Heading` with an explicit `level` (`1`–`4`) for headings
- ✅ Use `Typography.Paragraph` for body copy; `color="muted" size="sm"` is the standard
  treatment for secondary/description text
- ✅ `Card.Header` titles are `Typography.Heading level={4}`, descriptions are
  `Typography.Paragraph color="muted" size="sm"`
- ❌ Avoid raw heading tags (`<h1>`–`<h4>`) outside of MDX content
- ❌ There is no `Typography.H4`, `Typography.TextSm`, or default export — those are v2-era
- ⚠️ Exception: raw tags allowed only for MDX blog content and image overlay text

**Card Header Pattern** (standard for all cards):

```tsx
import { Card, Typography } from "@heroui/react";

<Card.Header className="flex flex-col items-start gap-2">
  <Typography.Heading level={4}>Card Title</Typography.Heading>
  <Typography.Paragraph color="muted" size="sm">
    Card description text
  </Typography.Paragraph>
</Card.Header>
```

### Page Title Conventions

Dashboard pages use professional, SEO-aligned H1 titles that match the `<title>` tag. The `<title>` is generated from
the Next.js metadata template in `src/app/layout.tsx`:

- **Template** (inner pages): `%s - MotorMetrics` — the short brand suffix keeps titles
  within Google's ~60-character display limit. Do **not** add "(formerly SG Cars Trends)"
  to per-page titles; it gets truncated and pushes keywords out of the snippet.
- **Full brand** `MotorMetrics (formerly SG Cars Trends)` appears only where it has value:
    - Homepage `/` and `/about` — via `title.absolute` (bypasses the template).
    - All `openGraph.title` / `twitter.title` (social cards have no length penalty).
- **Evergreen titles for "latest data" pages**: pages backed by a stable URL that renders
  the latest month (`/cars`, `/cars/deregistrations`) use a fixed, keyword-focused `<title>` with **no month prefix**.
  The month lives in the H1 and meta description instead. Their `alternates.canonical` and
  `openGraph.url` must point to the **clean path** (no `?month=`) so all query-param
  variants consolidate to one indexed page.
- **Path segments** (`[make]`, `[type]`) get their own distinct title + canonical; **query
  params** (`?month`, `?compareA`, `?category`) never create indexable variants.
- Keep every indexed `<title>` ≤ 60 characters; content titles (`/blog/[slug]`,
  `/learn/[slug]`) are left full rather than truncated.

### Route Conventions

- **Sections** are top-level nouns: `/cars`, `/coe`, `/learn`, `/blog`. EV pages live under
  `/cars`, with no separate Electric section, and calculators live in the section they serve
  (`/cars/parf`, `/cars/arf`).
- **Segments** are lowercase kebab-case. Collections are plural, with a detail segment
  (`/cars/makes/[make]`).
- **Filters** (`?month`, `?category`, `?period`) stay query params, never path segments; see
  Page Title Conventions for canonicals.
- **Names**: a page is named for what it holds in its nav label, `<title>` and H1. Renaming any
  of those never needs a URL change.
- **Navigation** groups live in `src/config/navigation.ts`.

**Moving a URL is the last resort:**

- Check Search Console first. A URL with real search traffic keeps its path; retarget its
  title, description and H1 instead.
- Never move URLs in the same release as a framework migration, so a ranking drop has one
  cause.
- Redirects are permanent (`permanent: true`, a 308) in `redirects()` in `next.config.ts`. Each
  one carries a comment with the date added and a review date 12 months later, and a GitHub
  issue is opened for that review.
- At review, remove a redirect only if Search Console shows no impressions on the old URL for
  the past 3 months and no backlinks still point to it. Otherwise move the review out another
  12 months.
- A removed page with no equivalent returns 404. Do not redirect it to an unrelated page:
  Google treats that as a soft 404.

### Layout & Spacing Conventions

- ✅ Use `flex flex-col gap-*` for vertical spacing in containers
- ✅ Use `gap-*` for both horizontal and vertical spacing in flex/grid layouts
- ✅ Use `padding` for internal component spacing
- ✅ Prefer even gap values: `gap-2`, `gap-4`, `gap-6`, `gap-8`
- ❌ Avoid `space-y-*` utilities
- ❌ Avoid `mt-*`/`margin-top` for spacing between sibling elements
- ⚠️ Exception: `mt-*` acceptable only for icon alignment with text (e.g. `mt-1` for small icons)

**Rationale**: `gap-*` is predictable in flex/grid layouts and avoids the margin-collapsing issues that `space-y-*`
and `margin-top` introduce.

### Colour System

`src/app/globals.css` is the source of truth for the palette; `DESIGN.md` at the repo root
documents it and the HeroUI token bindings. If the two ever disagree, `globals.css` wins.

- Dark mode variables are in `src/app/globals.css`. Use HeroUI surface tokens (`bg-surface`,
  `bg-surface-secondary`) for card/panel backgrounds, never hardcoded `bg-white`
- ⚠️ Reserve `text-white` for image overlays only
- ❌ Never hardcode hex values in charts — use `var(--chart-N)`, index-based for per-bar colouring
  (`fill={`var(--chart-${index + 1})`}`). Single-highlight charts use `var(--chart-1)` plus `bg-default-200`

### OpenGraph Images

Only the segments people share get their own card, through the `opengraph-image.tsx` /
`twitter-image.tsx` file conventions: the home page, the COE pages, the blog, the learn guides and the
cars overview pages. Those pages never set `openGraph.images` or `twitter.images`, because a
page-level `images` key replaces the file-based image.

Every other page names a static image in its `openGraph` block, because a page's own `openGraph`
discards any image inherited from a parent segment; Next.js reuses it for `twitter:image`. The
constants are in `@web/lib/metadata/social`:

- Makes, make comparisons and the learn index use a section card
  (`makesCardImages`, `learnCardImages`, …): one image shared by the section's index and detail
  pages. The route handler at `src/app/og/[card]/route.tsx` draws them with the `Article` card (pill,
  title, one line, no date) and prerenders each at build time through `generateStaticParams`, so
  they cost no render and follow the shared frame. Their copy lives in that file.
- About, advertise, brand, contact and legal use `siteCardImages`, the root `/opengraph-image`.

Social referrals were under 1% of visitors and none landed on make, fuel-type, vehicle-type,
comparison or learn pages (PostHog, 90 days to 2026-11-14), so per-page cards there were not worth
prerendering.

Cards live in `src/lib/og/cards` and data in `src/lib/og/data.ts`; see the Next.js `opengraph-image`
and `twitter-image` file conventions.

**Constraints**:

- Inline `style` objects only (no CSS classes)
- Flexbox supported, Grid **not** supported
- Font files must be loaded explicitly (`.ttf`)
- Server-side only (no React hooks)

**Testing**: visit `/coe/results/opengraph-image` directly, or use the Facebook/Twitter/LinkedIn social debuggers.

### Testing Strategy

Test descriptions start with "should" (`it("should render title and children")`, not `it("renders …")`).

Vitest runs two projects: `unit` (`*.test.ts`, Node) and `browser` (`*.test.tsx`, Vitest Browser Mode in
headless Chromium). Component tests use `render` from `vitest-browser-react` and assert with
`await expect.element(locator)`; `@testing-library/react` and jsdom are not used. Run
`pnpm turbo run @motormetrics/web#playwright:install` once before running the browser project locally.

### Environment Configuration

Web-specific variables (see root `AGENTS.md` for the cross-cutting ones):

- `BLOB_STORE_ID` and `BLOB_WEBHOOK_PUBLIC_KEY` configure the existing public Vercel Blob store for
  car logos, blog images and encrypted social media. The SDK uses the project's `VERCEL_OIDC_TOKEN`.
  Run `vercel env pull` locally. Preview and production require the shared store.
- Social uploads use 15-minute presigned requests scoped to a single `social/<uuid>.bin` path and size.
  The browser encrypts each file in 1 MiB AES-256-GCM chunks before uploading. The authenticated admin
  route verifies the original bytes and saves the per-file key in `media_assets.metadata.encryption`.
  Treat this metadata and database backups as secrets. Never expose raw metadata to clients or logs.
  The admin route decrypts previews and downloads on demand. Approval leaves the file encrypted.
  Without a store ID, `next dev` keeps original files on the uploading machine in `apps/web/.vercel/social-media/`.
- `NEXT_PUBLIC_FEATURE_FLAG_UNRELEASED`: env switch for leftover unreleased UI (PQP renewal comparison).
  Preview/production gates for other surfaces use Vercel Flags in `src/flags.ts`, not this public env var
- `FLAGS` / `FLAGS_SECRET`: Vercel Flags server SDK key and signing secret, used by the Flags SDK
  (`src/flags.ts`). Both are set per environment on Vercel; run `vercel env pull` to sync locally.
  Without them, flags fall back to their `defaultValue` (`false`). Toggle independently in preview vs
  production via the dashboard or `vercel flags enable|disable --environment`. Keys:
  `advertise-page`. (`advertise-nav` and `blog-nav` were removed: they were
  read at request time in the main layout, which pulled every page out of the static shell.)
- `NEON_REALTIME_SECRET` / `NEON_REALTIME_URL`: Neon Realtime, per Neon branch (enable it
  with `neon realtime enable`; `neon env pull --service realtime` writes both). `/api/coe/live` seals
  the same-day COE results query with the secret; `CoeResultsLive` opens the WebSocket at the URL during
  the weekday results window. Without them the live refresh is off and pages still show interim results
  on load
- `VERCEL_ENV`: social media redirects and production-only features activate only when this is `"production"`
- `NEXT_PUBLIC_VERCEL_URL`: client-side deployment URL, without the `https://` protocol. `SITE_URL` falls back to it
  when `NEXT_PUBLIC_SITE_URL` is unset

**Vercel Related Projects**: `vercel.ts` at the web app root references API project ID
`prj_fyAvupEssH3LO4OQFDWplinVFlaI`, resolved via `withRelatedProject()` in `src/config/index.ts`. This means preview
deployments reach the right API automatically, with no per-environment configuration. Falls back to
`NEXT_PUBLIC_API_URL`, then `https://api.motormetrics.app`.


<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
