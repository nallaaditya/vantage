# Vantage

Dealership performance dashboard: what is healthy, what is not, and what to do next. Built for the Industrial IQ take-home.

> Status: **Phase 0** (scaffold). Screens are placeholders; the app shell, design system, theme, API skeleton, Swagger and tests are in place.

## Layout

```
client/   React + Vite + TypeScript + Tailwind (design tokens in src/design-system/tokens.css)
server/   NestJS 11 + Fastify + TypeScript (Swagger at /docs)
docs/     prerequisites, architecture notes
```

## Requirements

Node 22, pnpm 10, Docker (for local Postgres).

## Run locally

```bash
pnpm install
cp server/.env.example server/.env      # then fill in values
cp client/.env.example client/.env.local
pnpm db:up                              # Postgres (pgvector) on :5432
pnpm dev:server                         # http://localhost:3000/api/v1/health , docs at /docs
pnpm dev:client                         # http://localhost:5173
```

## Checks

```bash
pnpm typecheck && pnpm lint && pnpm test && pnpm build
```

## Conventions

- Branches: `feature/<name>`, one per phase, merged by pull request.
- Strings live in `client/src/i18n/locales`, never inline. Colors, sizes and radii live in design tokens.
- Every API error has the shape `{ error: { code, messageKey, status, requestId, details } }`.
- Secrets live in `.env` files that are git-ignored. `.env.example` lists every variable.

## Deployment (planned)

Client on Vercel. API as a Docker image pushed to AWS ECR and run on EC2 behind Caddy (HTTPS). Database on AWS RDS PostgreSQL. Files in S3 with signed multipart upload and signed download links. See `docs/prerequisites.md`.
