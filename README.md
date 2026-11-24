# Vantage

Dealership performance dashboard: what is healthy, what is not, and what to do next. Built for the Industrial IQ take-home.

> Status: **Phase 2** (dashboard UI). First-run data load, Overview, branch and rep drill-down, Funnel and Action Center are built. Leads explorer, import wizard, exports, forecast, settings and AI come next.

## Layout

```
client/   React + Vite + TypeScript + Tailwind (design tokens in src/design-system/tokens.css)
server/   NestJS 11 + Fastify + TypeScript (Swagger at /docs)
docs/     prerequisites, architecture notes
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

| Screen                | What it answers                                                                                      |
| --------------------- | ---------------------------------------------------------------------------------------------------- |
| First run             | Empty workspace: three-step story (data, analytics, intelligence) and one button to load the dataset |
| Overview              | One-line headline, six KPIs with change and target, monthly revenue, top actions, branch league      |
| Branches, Branch page | Compare branches; one branch's KPIs, reps and funnel                                                 |
| Reps, Rep page        | Sales officers ranked; one rep's KPIs and funnel                                                     |
| Funnel                | Where leads drop out and why they were lost (fixable reasons highlighted)                            |
| Action Center         | Every ranked action with rupees at stake and a next step                                             |

Filters (period, branch, source, model) are in the address bar, so any view can be shared as a link.
Client API types are generated from the server's Swagger: `pnpm --filter client gen:api` (server running).

## API (Swagger at `/docs`)

| Endpoint                                    | Purpose                                                                       |
| ------------------------------------------- | ----------------------------------------------------------------------------- |
| `GET /api/v1/health`                        | App and database status                                                       |
| `GET /api/v1/ingest/status`                 | Is there data, and when was it last imported                                  |
| `POST /api/v1/ingest/sample`                | Load the assignment dataset (safe to repeat)                                  |
| `GET /api/v1/ingest/connectors`, `/batches` | Data sources and import history                                               |
| `DELETE /api/v1/ingest/data`                | Demo reset (blocked when `ALLOW_DATA_RESET=false`)                            |
| `GET /api/v1/metrics/meta`                  | Filter options and date bounds                                                |
| `GET /api/v1/metrics/overview`              | KPIs, trend, branch league, headline. Add `branchId` or `repId` to drill down |
| `GET /api/v1/metrics/reps`, `/funnel`       | Rep ranking; funnel and loss reasons                                          |
| `GET /api/v1/insights`                      | Ranked actions with rupees at stake                                           |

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

Runs as a non-root user and applies migrations at startup. Pushing to ECR is in `docs/prerequisites.md`.

## Deployment (planned)

Client on Vercel. API as a Docker image pushed to AWS ECR and run on EC2 behind Caddy (HTTPS). Database on AWS RDS PostgreSQL. Files in S3 with signed multipart upload and signed download links. See `docs/prerequisites.md`.
