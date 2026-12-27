# AGENTS.md

Guidance for coding agents (Claude Code, Codex, Cursor, and others) working in this repository.

## Documentation Access

Automatically use Context7 for code generation and library documentation.

## GitHub Operations

Prefer the GitHub MCP tools (`mcp__github__*`) over the `gh` CLI for issues and checks.

**Pull requests are the exception**: open and update PRs with the `create-pr` skill, not raw `gh` or MCP calls. It encodes the title and body conventions.

## Commands

**Package manager is pnpm.** A `pnpm-lock.yaml` is present, so never use npm, npx, or yarn. Non-obvious invocations:

- `pnpm test:web -- <path>` - Run specific web tests (use Turborepo commands, not filter syntax)
- `pnpm db:migrate:check` - Check migration status
- `pnpm auth:generate` - Generate authentication schema

*Other scripts are in `package.json`. See component AGENTS.md files for service-specific commands and workflows.*

## Dependency Management

Dependency versions are centralised via **pnpm catalog**: shared versions live in `pnpm-workspace.yaml`, and workspace
packages reference them with `"package": "catalog:"` rather than a literal version.

## Code Style

### TypeScript

- Avoid `any` type - prefer `unknown` with type guards
- Use workspace imports: `@motormetrics/database`, `@motormetrics/utils`, `@motormetrics/types`
- Import workspace packages by **subpath**, not through a barrel: `@motormetrics/utils/slugify`,
  `@motormetrics/database/schema`, `@motormetrics/ai/embedding`. Each package's `package.json`
  `exports` map is the public API — a new public module needs a new entry there.
  `@motormetrics/types` is the exception: it is a single flat file of type declarations
  with nothing to split, so it keeps a plain package entry point.

### Naming Conventions

- **Files**: Avoid redundant prefixes (✅ `cars/make.ts` not ❌ `cars/cars-make.ts`)
- **Variables**: Use descriptive names (✅ `record`, `result`, `item` not ❌ `p`, `d`, `r`, `i`)

### Other

- Error handling: try/catch with specific error types
- Spelling: English (Singapore), in code, comments, and documentation

## Testing

- Location: beside the file under test (`trends.ts` → `trends.test.ts`), file suffix `.test.ts` or `.test.tsx`. Do not
  add `__tests__` directories. Two remain (`packages/ai/src`, `packages/logos/src/services`), each holding a second
  suite whose name clashes with the one beside the source; merge the pair before removing the directory
- Component tests: Focus on functionality over implementation

## Environment Variables

Core cross-cutting variables:

- `DATABASE_URL` - PostgreSQL connection string
- `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` - Redis configuration
- `MOTORMETRICS_API_TOKEN` - Bearer token for REST API authentication (used by MCP server and external clients)
- `CRON_SECRET` - Auto-provisioned by Vercel; used to authenticate cron job requests via `Authorization: Bearer <CRON_SECRET>`

*See component AGENTS.md files for service-specific environment variables.*

## Deployment

Vercel, Singapore region. Push to main deploys production; pull requests get preview URLs.

The database is the `motormetrics-pg18` Neon project (Postgres 18, which Neon Realtime
needs), connected through the Neon Vercel integration. The integration creates a
`preview/<git-branch>` Neon branch for each preview deploy, branched from `production`, and
sets that deploy's `DATABASE_URL` and `NEON_REALTIME_*` variables.

`vercel-build` runs `next build` before `db:migrate`, so **every successful build applies
pending migrations**, and the build itself runs against the schema as it was before them. A
preview applies them to its own `preview/<git-branch>` branch, so an unmerged PR's migration
no longer lands anywhere shared. The `vercel-dev` branch (the
Vercel Development environment, used locally) is managed by `db:push` instead and
receives no migrations.

## Domain Convention

- **API**: `<service>.<environment>.motormetrics.app` (e.g., `api.motormetrics.app`)
- **Web**: `<environment>.motormetrics.app` with apex for production (e.g., `motormetrics.app`)
- **New services**: Use service subdomain pattern

See `domain-management` skill for DNS configuration and routing details.

## Data Models

PostgreSQL with Drizzle ORM. **Naming strategy is deliberately mixed**: table names are `snake_case` while
column names are `camelCase`. This is intentional — do not "fix" it to match on either side.

*See [packages/database/AGENTS.md](packages/database/AGENTS.md) for detailed schemas and migrations.*

## Documentation Maintenance

- **Root AGENTS.md**: Monorepo-wide guidelines, tooling, cross-cutting concerns
- **Component AGENTS.md**: Component-specific implementation (`apps/*/AGENTS.md`, `packages/*/AGENTS.md`)
- **README.md**: Package setup, usage instructions, user-facing features
- **docs/architecture/**: System architecture documentation with Mermaid diagrams

**Rule of thumb:** Component-specific changes → component docs. Cross-cutting changes → root docs.

See `readme-updates` and `mermaid-diagrams` skills for documentation workflows.

## Issue Tracking

Work is tracked in **MotorMetrics planning**, a private claude.ai artifact with its own database. Find it by title
with the claude-artifacts `list_artifacts` tool, then read and write items with the `db_*` tools. Each item is one
document in the `issues` collection: `mm-<number>` was a GitHub issue here, `plan-<number>` came from the private
planning repo, and `new-<number>` was added in the tracker. Milestones are in `meta/config`.

GitHub issues are only for bug reports from the public. Do not open one for planned work, and do not add markdown
TODO lists or introduce another tracker. Merging a pull request does not close a tracker item, so update its status
(`open`, `doing`, `parked`, `done` or `dropped`) by hand. This repo is public: keep strategy and unfixed security
findings in the tracker.
