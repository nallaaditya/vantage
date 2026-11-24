# Vantage

Dealership performance dashboard: what is healthy, what is not, and what to do next. Built for the Industrial IQ take-home.

> Status: dashboard, drill-down, Action Center with repeating patterns, Funnel, Forecast, Compare, rankings, a report builder, Leads explorer, Excel import, exports, Downloads, configurable rules, status colours and Overview layout, eight languages and AI summaries are built. Design and trade-offs are in [DECISIONS.md](DECISIONS.md).

## Layout

```
client/   React + Vite + TypeScript + Tailwind (design tokens in src/design-system/tokens.css)
server/   NestJS 11 + Fastify + TypeScript (Swagger at /docs)
deploy/   compose file, Caddyfile and script that run on the EC2 box
docs/     AWS setup, deploy steps, data notes, prerequisites
```

## Requirements

Node 22, pnpm 10, Docker (for local Postgres and the tests, which use a throwaway `vantage_test` database).

## Run locally

```bash
pnpm install
cp server/.env.example server/.env      # then fill in values
cp client/.env.example client/.env.local
pnpm db:up                              # Postgres (pgvector) on :5432
pnpm dev:server                         # http://localhost:3000/api/v1/health , docs at /docs
curl -X POST localhost:3000/api/v1/ingest/sample   # load the dataset
pnpm dev:client                         # http://localhost:5173
```

## Screens

| Screen                | What it answers                                                                                                           |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| First run             | Empty workspace: three-step story (data, analytics, intelligence) and one button to load the dataset                      |
| Overview              | This month: headline, pacing, KPIs, running revenue vs target, why revenue moved, rupee leaks, actions, branch exceptions |
| Branches, Branch page | Compare branches; one branch's KPIs, reps and funnel                                                                      |
| Reps, Rep page        | Sales officers ranked; one rep's KPIs and funnel                                                                          |
| Funnel                | Where leads drop out and why they were lost (fixable reasons highlighted)                                                 |
| Action Center         | Every ranked action with rupees at stake and a next step                                                                  |
| Forecast              | Next 30 days from run-rate and the stage-weighted pipeline, per branch, plus what-if sliders                              |
| Leads                 | Search, filters, infinite scroll, select rows or everything matching, export to Excel or JSON                             |
| Import                | Excel to S3 in signed parts, column mapping wizard, dry run, background job, rejected rows as Excel                       |
| Downloads             | Exports and rejected-rows files, with progress, kept 7 days                                                               |
| AI Assistant          | Ask questions in plain words; AI summary cards on Overview, Branch and Rep pages                                          |
| Compare               | Any two periods side by side by branch, rep, source or model; says so when a period has no data                           |
| Reports               | Build charts and tables (bar, line, pie, scatter with correlation, table); show saved ones on the Overview                |
| Settings              | Theme, language (8), currency, stale-lead days, as-of date, business rules, status colours, Overview layout               |

Filters (period, branch, source, model) are in the address bar, so any view can be shared as a link.
Client API types are generated from the server's Swagger: `pnpm --filter client gen:api` (server running).

## API (Swagger at `/docs`)

| Endpoint                                                              | Purpose                                                                       |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `GET /api/v1/health`                                                  | App and database status                                                       |
| `GET /api/v1/ingest/status`                                           | Is there data, and when was it last imported                                  |
| `POST /api/v1/ingest/sample`                                          | Load the assignment dataset (safe to repeat)                                  |
| `GET /api/v1/ingest/connectors`, `/batches`                           | Data sources and import history                                               |
| `DELETE /api/v1/ingest/data`                                          | Demo reset (blocked when `ALLOW_DATA_RESET=false`)                            |
| `GET /api/v1/metrics/meta`                                            | Filter options and date bounds                                                |
| `GET /api/v1/metrics/overview`                                        | KPIs, trend, branch league, headline. Add `branchId` or `repId` to drill down |
| `GET /api/v1/metrics/reps`, `/funnel`                                 | Rep ranking; funnel and loss reasons                                          |
| `GET /api/v1/metrics/rank`, `/compare`                                | Ranked branches, reps, sources or models; two periods side by side            |
| `GET /api/v1/insights`, `/insights/patterns`                          | Ranked actions with rupees at stake; repeating patterns with a plan           |
| `/api/v1/reports` (`/catalog`, `/preview`, CRUD, `/:id/result`)       | Report builder: whitelisted descriptions, never raw SQL                       |
| `GET /api/v1/forecast`                                                | 30-day outlook: run-rate, weighted pipeline, per branch                       |
| `GET /api/v1/leads`                                                   | Filtered, sorted, paged leads                                                 |
| `POST /api/v1/files/uploads` (+ `/complete`)                          | Start and finish a signed multipart upload to S3                              |
| `GET /api/v1/imports/fields`, `POST /inspect`, `/preview`, `/imports` | Excel import: fields, read the workbook, dry run, start the job               |
| `POST /api/v1/exports/leads`                                          | Export leads (all matching, or selected ids) as a job                         |
| `GET /api/v1/jobs`, `/jobs/:id`, `/jobs/:id/download`                 | Job list, progress, signed download link                                      |
| `GET /api/v1/ai/status`, `POST /ai/briefing`, `/ai/ask`               | AI summaries and questions, answered from computed facts only                 |
| `GET/PUT /api/v1/settings`, `POST /settings/reset/:key`               | Account settings: stale days, as-of date, rates, rules, appearance, layout    |
| `GET /api/v1/currency/rates`                                          | Live exchange rates from rupees, cached 12 hours                              |

Filters on the metrics endpoints: `from`, `to`, `asOf`, `branchId`, `repId`, `source`, `model`, `staleDays`.
See `docs/data-notes.md` for how each number is defined.

## Checks

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

## Conventions

- Formatting: Prettier (4 spaces, single quotes; JSON, YAML and Markdown use 2). Config is in `.prettierrc`; VS Code format-on-save is set in `.vscode/settings.json`. CI runs `pnpm format:check`.
- Branches: `feature/<name>`, one per phase, merged by pull request.
- Strings live in `client/src/i18n/locales`, never inline. Colors, sizes and radii live in design tokens.
- Every API error has the shape `{ error: { code, messageKey, status, requestId, details } }`.
- Secrets live in `.env` files that are git-ignored. `.env.example` lists every variable.

## Docker image (API)

```bash
docker build -f server/Dockerfile -t vantage-api:dev .
docker run --rm -p 3000:3000 --network vantage_default \
  -e DATABASE_URL=postgresql://vantage:vantage@vantage-db:5432/vantage vantage-api:dev
```

Runs as a non-root user and applies migrations at startup. Pushing to ECR and running it on EC2 is in `docs/deploy.md`.

## Deployment

Client on Vercel. API as a Docker image pushed to AWS ECR and run on EC2 behind Caddy (HTTPS). Database on AWS RDS PostgreSQL. Files in S3 with signed multipart upload and signed download links. Create the AWS pieces with `docs/aws-setup.md`, then follow `docs/deploy.md`.

Uploads need `S3_BUCKET` in `server/.env`; without it the rest of the app works and uploads answer with a clear "storage not set up" message.
