# Qudra Engineering Skills

> The default playbook for every new Qudra project. Derived from a close study of
> `guidewire-frontend`, `guidewire-admin-frontend`, `benchmarc-frontend`,
> `benchmarc-backend`, `noh-school-backend`, and `megaz-app-backend`.
>
> **All new projects are monorepos.** The stack below is preserved: React on the front,
> Django on the back, PostgreSQL, Redis/Celery, Docker, GHCR, and the existing deploy pipeline.
> This file is prescriptive. Follow it unless a documented reason says otherwise.

---

## 0. How to use this file

- New project? Start at **§2 Monorepo layout**, then copy the **§14 checklists**.
- Picking a frontend shape? Read **§4.1** and the decision table.
- Building an API? Read **§5 Backend playbook** and **§6 Shared contracts**.
- Shipping? Read **§8 Docker**, **§9 Deployment**, **§10 CI/CD**.
- Reviewing a PR? Run the **§13 anti-patterns** and **§14 checklists**.
- When two repos disagree, the newer, better-tested pattern wins — and this file gets updated.

---

## 1. Canonical stack

| Layer            | Decision                                                                                          | Notes                                                            |
| ---------------- | ------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Language (FE)    | TypeScript, `strict: true`                                                                        | No JS-only features.                                             |
| UI runtime       | React 19                                                                                          | Server Components only in Next.                                  |
| Product frontend | **Next.js 16 App Router**                                                                         | Default when SEO/SSR/auth callbacks matter.                      |
| SPA frontend     | **Vite 6+ + React Router 7**                                                                      | Internal/admin/static apps.                                      |
| Styling          | Tailwind CSS v4 (CSS-first)                                                                       | No `tailwind.config.js`.                                         |
| Components       | shadcn/ui on Radix or Base UI                                                                     | `components/ui` only; compose in features.                       |
| Icons / motion   | lucide-react · tw-animate-css                                                                     | Sonner for toasts.                                               |
| Server state     | TanStack Query                                                                                    | Query keys module, retries, invalidation.                        |
| Forms            | react-hook-form + zod                                                                             | `@hookform/resolvers/zod`.                                       |
| Language (BE)    | Python 3.13                                                                                       | 3.12+ required by Django 6.                                      |
| Framework        | Django 6 + Django REST Framework                                                                  | No FastAPI/Flask for new work.                                   |
| Auth             | djangorestframework-simplejwt                                                                     | Rotating refresh tokens; blacklist app.                          |
| API docs         | drf-spectacular                                                                                   | `/api/schema/`, `/api/docs/`.                                    |
| DB               | PostgreSQL 16                                                                                     | `psycopg[binary]` (psycopg 3) for new; `psycopg2-binary` legacy. |
| Async            | Celery 5 + Redis                                                                                  | Worker + beat; same image, different command.                    |
| Files            | S3-compatible (AWS S3 / DO Spaces / MinIO)                                                        | `django-storages`, `boto3`.                                      |
| Server           | Gunicorn (+ WhiteNoise)                                                                           | `uvicorn` only for ASGI-only services.                           |
| Lint/format      | ruff (BE) · ESLint (FE)                                                                           | ruff line length 100.                                            |
| Tests            | pytest + pytest-django (BE) · Vitest + Testing Library (FE)                                       | Contract tests for API clients.                                  |
| Packaging        | `uv` + `pyproject.toml` (BE) · pnpm workspaces + Turborepo (FE)                                   | New projects only.                                               |
| Containers       | Multi-stage Docker, non-root, `PORT`-aware                                                        | One Dockerfile per deployable.                                   |
| Registry         | GHCR `ghcr.io/qudra-io/<repo>`                                                                    | Tags: `dev`, `main`, `dev-<sha>`.                                |
| Deploy           | DO Swarm via `docker-deploy` (default) · Cloud Run via `terra` · Cloudflare Workers (edge/static) | See §9.                                                          |

---

## 2. Monorepo layout

Use **pnpm workspaces + Turborepo** for JS, keep Python isolated, and put all deployables in `apps/`/`services/`.

```text
repo/
├── apps/
│   ├── web/                 # customer app (Next or Vite)
│   ├── admin/               # internal console (Next static or Vite)
│   └── widget/              # optional: embeddable widget
├── services/
│   └── api/                 # Django project (pyproject.toml, manage.py)
├── packages/
│   ├── ui/                  # shared shadcn primitives + tokens
│   ├── api-client/          # typed client, envelope, JWT refresh
│   ├── contracts/           # OpenAPI-derived types / zod schemas
│   ├── eslint-config/       # shared lint config
│   └── tsconfig/            # shared tsconfig bases
├── infra/
│   ├── docker/              # Dockerfiles, entrypoints
│   ├── compose/             # local dev compose
│   └── deploy/              # staging/prod compose fragments
├── .github/workflows/       # path-filtered CI + deploy
├── docs/                    # ARCHITECTURE.md, ADRs, TECH_SPEC.md
├── turbo.json
├── pnpm-workspace.yaml
└── README.md
```

Rules:

- **One image per deployable.** `apps/web`, `apps/admin`, `services/api` each get their own Dockerfile and tag.
- **`packages/*` are source-only.** Consumed via workspace protocol; no prebuilt artifacts committed.
- **Python is not a pnpm workspace.** `services/api` owns its `uv.lock`; the root doesn't.
- **Path-filter CI.** A UI-only change must not rebuild the API. Use Turborepo filters or `paths:`.
- **Root scripts are the interface:** `pnpm dev/build/test/lint`, plus `make api-test`, `make deploy-*`.
- **No cross-imports** from `apps/*` into another app. Share through `packages/*`.

> Deploy note: today's `terra` repo assumes **one repo → one service** at the repo root (it reads a root
> `Dockerfile`/compose). A monorepo breaks that assumption. For monorepos, deploy each app as its own
> image via `docker-deploy` (compose references the per-app image) and use path-filtered triggers. If you
> adopt `terra`, extend it with a `build_path`/`dockerfile_path` per app first — do not rely on root detection.

---

## 3. Golden rules

1. **Types end-to-end.** TypeScript strict on the FE; typed serializers and explicit response schemas on the BE.
2. **One API contract.** Backend publishes OpenAPI; the FE client is generated from or checked against it.
3. **Same-origin by default.** Put `/api/*` behind the frontend's own origin (Worker proxy or reverse proxy) so CORS is not load-bearing.
4. **Build-time frontend config.** `NEXT_PUBLIC_*`/`VITE_*` are inlined at build. Never expect runtime env to reach the bundle.
5. **Secrets never live in code or build args that ship.** Use the platform secret store / server `.env`.
6. **Migrations are a deploy step, not a worker side effect.** Run once; workers set `RUN_MIGRATIONS=False`.
7. **Every service has `/health` and `/api/v1/`.** Health proves the DB; version the API from day one.
8. **Non-root containers, pinned bases, minimal runtime.** Remove build tooling from the final image.
9. **`dev` → staging, `main` → production.** Never push to `main`; promote by merge.
10. **Copy the closest repo before inventing.** The six reference repos are the source of truth.

---

## 4. Frontend playbook

### 4.1 Choose the shape

| Requirement                                                   | Use                                | Why                                                                          |
| ------------------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------------------- |
| SEO, SSR, auth callbacks, server components, marketing + app  | **Next.js 16 (App Router)**        | `guidewire-frontend`, `guidewire-admin-frontend`.                            |
| Authenticated dashboard / internal console / static marketing | **Vite + React Router 7**          | `benchmarc-frontend`: smaller, faster, no server.                            |
| Next app that must also run as a container **and** static     | Next with an `output` switch       | `NEXT_STANDALONE=1` → `standalone` for Docker; default `export` for Workers. |
| Edge SSR for Next                                             | **OpenNext on Cloudflare Workers** | Only with Workers Paid.                                                      |

**Do not** mix frameworks inside one app. Both shapes use the same UI/data stack below.

### 4.2 Project structure

Next:

```text
app/
  (dashboard)/layout.tsx        # route groups = shells
  auth/page.tsx
  layout.tsx
  globals.css                   # Tailwind v4 + tokens
components/
  ui/                           # shadcn primitives only
  <feature>/                    # feature components
lib/
  api.ts                        # THE HTTP client
  store.ts                      # auth/session store
  utils.ts                      # cn(), formatters
```

Vite:

```text
src/
  api/                          # client.ts, endpoint.ts, errors.ts, query-keys.ts, schemas/
  app/                          # providers.tsx, query-client.ts, router.tsx
  components/{ui,<feature>}/
  lib/
  main.tsx
  index.css
```

- `@/*` path alias always.
- Route groups/shells at the top; feature folders below.
- `components/ui` contains only primitives; compose them in feature components.
- Keep `AGENTS.md`/`CLAUDE.md` generation off in Next (`agentRules: false`).

### 4.3 UI and design system

- **Tailwind v4, CSS-first.** `@import "tailwindcss";` + `@theme`/`@theme inline`; no JS config.
- **shadcn/ui** with Radix or Base UI. Register only what you use; keep variants in `components.json`.
- **Design tokens are CSS variables**, using `oklch()`; dark mode via `@custom-variant dark (&:is(.dark *))`.
- **Brand rules beat defaults.** If the brand forbids shadows/gradients (e.g. Benchmarc), zero them globally in `@theme`.
- **Fonts are bundled** (`@fontsource-variable/*` for Vite, `next/font` for Next). No runtime font CDN.
- **Icons:** lucide-react only. **Toasts:** sonner. **Class merging:** `cn()` (clsx + tailwind-merge).
- Accessibility is required: keyboard focus, labels, `aria-*`, colour contrast; never rely on colour alone.

### 4.4 Data, state, forms

- **Server state:** TanStack Query. One `QueryClient`, one `query-keys.ts`. Set `staleTime`, disable window-focus refetch unless needed, cap retries.
- **Mutations:** centralise error toasts in the `MutationCache`; opt out per mutation with `meta.silentError`.
- **Forms:** react-hook-form + zod. Reuse zod schemas from `packages/contracts` where possible.
- **Client state:** local state first; tiny global stores (zustand) only for cross-page concerns.
- **Never** call `fetch`/`axios` from components. All transport lives in `lib/api.ts` / `src/api/client.ts`.

### 4.5 Auth

- JWT access + refresh (simplejwt). Access tokens short-lived; refresh rotates.
- One shared client with a **single-flight 401 interceptor**: queue requests, refresh once, retry, or clear session and redirect.
- Do **not** attempt refresh for `/auth/*` endpoints — surface credential errors to the form.
- Store tokens per app; never log them. Prefer httpOnly cookies when a same-origin proxy exists; otherwise localStorage with rotation and short expiry.
- Persist non-secret UI state (last org, theme) separately from tokens.

### 4.6 Configuration

```bash
# Next (build-time)
NEXT_PUBLIC_API_BASE_URL=https://<app>-api-dev.qudra.io
NEXT_PUBLIC_GOOGLE_CLIENT_ID=...
# Vite (build-time)
VITE_API_BASE_URL=https://<app>-api-dev.qudra.io
BENCHMARC_API_PROXY=http://localhost:8000   # dev only
```

- Accept both a bare origin and a versioned base; normalise to `/api/v1`.
- In Docker, declare as `ARG` **and** `ENV`, and fail the build if required and empty.
- Local dev proxies `/api` to the backend so the browser stays same-origin.

### 4.7 Security headers

- Next: set `X-Frame-Options`, `CSP frame-ancestors`, `Referrer-Policy` in `next.config.ts` `headers()`.
- Static export: same headers in `public/_headers` (Cloudflare) because `headers()` is unsupported.
- Embeddable widgets: exclude the iframe route from frame restrictions and enforce allowed domains server-side instead.

### 4.8 Testing and quality

- Vitest + Testing Library; jsdom. Test the API client (envelope, refresh, errors) with contract tests.
- `tsc --noEmit`, ESLint, `npm test`, `npm run build` all pass in CI.
- Prefer behaviour tests over snapshot tests; avoid testing implementation details.

---

## 5. Backend playbook

### 5.1 Project structure — Django Styleguide

```text
services/api/
├── config/                  # settings.py, urls.py, wsgi.py, celery.py
├── <domain>/                # one app per bounded context
│   ├── models.py
│   ├── views.py             # HTTP only
│   ├── serializers.py       # validation + shaping only
│   ├── services.py          # business logic / writes
│   ├── selectors.py         # reusable reads
│   ├── urls.py
│   └── tests/
├── common/                  # exceptions, responses, renderers, pagination, storage
├── manage.py
└── pyproject.toml
```

- **Views** validate/route/respond. **Serializers** validate/shape. **Services** own writes and transactions. **Selectors** own reads.
- No business logic in views or serializers; no ORM queries duplicated across views.
- Multi-tenant models carry `tenant_id` and are scoped in selectors/services, never left to callers.
- Apps are named for the domain (`payments`, `students`, `invoices`), not the layer.

### 5.2 Settings and configuration

- 12-factor env. `SECRET_KEY`, `DEBUG`, `ALLOWED_HOSTS`, `DATABASE_URL`, `REDIS_URL`/`CELERY_BROKER_URL`, `CORS_ALLOWED_ORIGINS`, `CSRF_TRUSTED_ORIGINS`, `FRONTEND_URL`, S3 vars.
- Load `.env` in dev only; production gets real env vars/secrets. Commit `.env.example`, never `.env`.
- Choose one parser (`django-environ`, `python-decouple`, or `python-dotenv`) and use it consistently.
- `DEBUG=False` in production; `ALLOWED_HOSTS` explicit; `CORS_ALLOW_ALL_ORIGINS` **never** in production.
- Add `SECURE_*`, `SESSION_COOKIE_SECURE`, `CSRF_COOKIE_SECURE` behind HTTPS.

### 5.3 API contract

- Version from day one: `/api/v1/`. Ops endpoints: `/health`, `/api/health/`, `/api/schema/`, `/api/docs/`.
- Envelope (pick one per project and document it):
  ```json
  {
    "status": "success",
    "status_code": 200,
    "data": {},
    "message": null,
    "errors": []
  }
  ```
  Existing projects use `{ "success": true, "message": "", "data": {} }` — preserve it if already shipped;
  normalise in the client so the UI sees one shape.
- Pagination: `?page=` → `{ total_count, next, previous, results }`. Send `page_size`; support it server-side when needed.
- Errors: HTTP status + envelope; field errors as `"field: message"`. Never leak stack traces.
- Casing: snake_case on the wire by default; camelCase only if the whole product commits to it (Aza does). Never mix.
- `drf-spectacular` must generate a valid schema; schema changes are reviewable artifacts.

### 5.4 Auth and permissions

- simplejwt with rotating refresh + blacklist. Access token short, refresh longer.
- Default permission `IsAuthenticated`; public endpoints opt out explicitly.
- Roles/tenancy enforced in services/selectors, not only in views.
- Social login: verify provider tokens server-side; never trust client-supplied identity.
- Machine clients use scoped API keys, separate from user JWTs.

### 5.5 Async — Celery and Redis

- One image, three commands:
  ```yaml
  app: gunicorn config.wsgi:application ...
  worker-main: celery -A config worker --loglevel=info
  worker-beat: celery -A config beat --loglevel=info
  ```
- Workers set `RUN_MIGRATIONS=False` and `RUN_COLLECTSTATIC=False`.
- Tasks are idempotent, retryable, and small: pass IDs, not payloads. Use `autoretry_for`, backoff, `max_retries`.
- Scheduled work lives in `CELERY_BEAT_SCHEDULE`; document each job and its timezone.
- If the target can't run workers (static-only host), move scheduled work to Cloud Run Jobs / Scheduler or Cloudflare Queues/Workflows — don't silently drop it.

### 5.6 Storage

- S3-compatible via `django-storages` + `boto3`; support AWS S3, DO Spaces, MinIO through `AWS_S3_ENDPOINT_URL`.
- Store **keys**; resolve URLs at the edge. Private documents get expiring URLs.
- Local disk only for dev or single-node staging with an explicit `SERVE_MEDIA=True` + mounted volume.
- Set `MEDIA_URL`/`STATIC_URL` correctly; WhiteNoise serves static, never user media.

### 5.7 Health, logging, admin

- `/health` returns `{"status":"ok","database":"ok"}` and `503` when the DB is down.
- Structured logs to stdout; include request id, user id, tenant id; never log secrets.
- Django admin is fine for internal ops; guard it (staff-only, strong auth, optionally IP allowlist).
- Add Sentry/New Relic where the project already uses it; don't add both without a reason.

### 5.8 Migrations and entrypoint

- `entrypoint.sh`: wait for DB → `migrate --noinput` (bounded retries) → `collectstatic --noinput` → `exec "$@"`.
- Run migrations on **one** instance; if scaling, run a dedicated migrate job/step before rollout.
- Bind to `0.0.0.0:${PORT:-8000}`; honour Cloud Run's injected `PORT`.
- Gunicorn: 2–3 workers, threads/timeout via env; access log on.

### 5.9 Testing and quality

- pytest + pytest-django; PostgreSQL service in CI (never SQLite); factories over fixtures.
- Cover services/selectors, permissions, tenancy isolation, and API error paths.
- ruff: line length 100, `E,F,I,UP,B`; format check in CI.
- `python manage.py check --deploy` for production settings.

---

## 6. Shared contracts (FE ↔ BE)

1. **OpenAPI is the handshake.** Backend owns `/api/schema/`; frontend generates or validates types from it.
2. **One client file** knows transport: base URL normalisation, envelope unwrapping, JWT refresh, pagination, error flattening.
3. **Response envelope and pagination** are stable; changes are breaking and require a version bump.
4. **Auth flow:** `POST /auth/login` → `{ access, refresh, user }`; `POST /auth/refresh` → rotated pair; `Authorization: Bearer`.
5. **Same-origin strategy:** a Worker/reverse-proxy forwards `/api/*`; the browser never needs CORS. If cross-origin is unavoidable, use an explicit allowlist.
6. **Contract tests** live on both sides: FE client tests against recorded fixtures; BE schema tests ensure the shape.

---

## 7. Configuration and secrets

| Kind                | Where                        | Example                                         |
| ------------------- | ---------------------------- | ----------------------------------------------- |
| Frontend build-time | CI build args / Docker `ARG` | `NEXT_PUBLIC_API_BASE_URL`, `VITE_API_BASE_URL` |
| Backend runtime     | Server env / Secret Manager  | `DATABASE_URL`, `SECRET_KEY`, provider keys     |
| CI/CD               | GitHub secrets/vars          | `TOKEN`, registry creds, SSH keys               |
| Local               | `.env` (gitignored)          | copied from `.env.example`                      |

- Never commit real secrets, never print them, never bake them into images.
- Rotate `TOKEN`-style dispatch PATs; a dead token silently breaks deploys.
- Scope tokens narrowly: dispatch token → target repo only; Cloudflare → specific zone; DO → specific account.
- Provide `.env.example` that runs locally with sane defaults.

---

## 8. Docker standards

- Multi-stage: `deps` → `build` → `runtime`.
- Node: `node:22-alpine`; Python: `python:3.13-slim` (or `alpine` with wheels).
- Final image: non-root user, no compilers, no pip/setuptools if Trivy flags them, no tests/docs.
- Copy lockfiles first; use BuildKit cache; `npm ci`, `uv sync --frozen`.
- Bind to `0.0.0.0:${PORT:-...}`; set `EXPOSE` to match.
- Healthcheck against `/health` where the platform supports it.
- `.dockerignore` excludes `.git`, `.env`, node_modules, venvs, tests, caches.
- One Dockerfile per deployable; build with the monorepo root as context and an explicit `-f`.

**If `terra` (Cloud Run) will build the repo:** do not leave a root `docker-compose.yml`/`compose.yaml`
unless you intend compose mode — Terraform prefers compose over the Dockerfile. Put local compose under
`infra/compose/` with a non-detected name, or use a Dockerfile-only root.

---

## 9. Deployment

### 9.1 Default: DO Swarm via `docker-deploy`

- Image: `ghcr.io/qudra-io/<repo>:dev|main`.
- Compose: `staging/<app>/<service>/docker-compose.swarm.yml`.
- Traefik labels for host + port; external networks `proxy-ingress-overlay`, `psql-staging-network`, `redis-staging-network`.
- `env_file: .env` placed on the server at `/opt/qudra/<app>/<service>/staging/.env`.
- Workers and beat are services in the same stack.
- Domains: `<app>-api-dev.qudra.io` (backend), `<app>.dev.qudra.io` (frontend).
- Reusable deploy: `.github/workflows/_deploy.yml` → `docker stack deploy --prune --with-registry-auth --resolve-image=always`.

### 9.2 Cloud Run via `terra` (GCP)

- A repo per service today; monorepos need a `build_path` extension.
- Detection: compose (if present) else Dockerfile. Compose must mark one ingress container and avoid Docker-only hostnames/volumes.
- Frontends get the backend's `run.app` URL at build time.
- Published hostnames: `<subdomain>.qudra.dev` via the Cloudflare proxy Worker (not a load balancer).
- Terraform owns public invoker access; deploy steps must not pass `--allow-unauthenticated`.

### 9.3 Cloudflare Workers

- **Static/export:** `wrangler.jsonc` with `assets.directory`; optional Worker `main` for `/api/*` proxy.
- **Next SSR:** OpenNext; requires Workers Paid.
- **Django/Python:** do **not** run on Workers Free — CPU limits kill `django.setup()`. Use containers (Cloud Run/Swarm) instead.

### 9.4 Branch and environment model

| Branch | Environment      | Image tag       | Deploy |
| ------ | ---------------- | --------------- | ------ |
| `dev`  | staging          | `dev`           | auto   |
| `main` | production       | `main`/`latest` | auto   |
| PR     | ephemeral checks | —               | none   |

- Never deploy staging from a laptop; go through CI so the image is traceable.
- Manual deploy fallback: `workflow_dispatch` on the deploy repo with the branch input.

---

## 10. CI/CD template

Every deployable should have, path-filtered in a monorepo:

1. **Validate:** `tsc --noEmit`, ESLint, tests, build (FE); `ruff`, `manage.py check`, pytest (BE).
2. **Build:** Docker Buildx, GHA cache.
3. **Scan:** Trivy config + image. Staging: report; Production: fail on CRITICAL (or explicitly tracked exceptions).
4. **Push:** GHCR, lowercase repo name, tags `branch`, `branch-sha`, `latest` on default.
5. **Notify:** `repository_dispatch` to `Qudra-IO/docker-deploy` with `{ref, sha, branch}` and event `<repo>.build`.

Rules:

- A broken dispatch token is a silent outage. Rotate `TOKEN` and keep the notify job honest (don't mask it forever).
- Don't cancel in-progress production deploys; do cancel PR/staging duplicates.
- Keep builds reproducible: lockfiles, pinned base images, no `latest` for toolchains.
- Free disk before heavy builds (`docker image prune`, remove SDKs) on GitHub runners.

---

## 11. Security checklist

- [ ] Non-root container; read-only root FS where feasible.
- [ ] Secrets in the platform store, scoped and rotated; none in git/images/logs.
- [ ] `DEBUG=False`, explicit `ALLOWED_HOSTS`, CORS allowlist, CSRF trusted origins.
- [ ] HTTPS only; secure cookies; HSTS where possible.
- [ ] Security headers (frame-ancestors/X-Frame-Options, Referrer-Policy).
- [ ] JWTs short-lived; refresh rotation; logout revokes/blacklists.
- [ ] Tenant scoping enforced in services/selectors; tests prove isolation.
- [ ] Uploads validated (type/size), private files via signed URLs.
- [ ] Rate limiting on auth and write endpoints.
- [ ] Dependency and image scans in CI.
- [ ] Audit trail for admin writes.

---

## 12. Observability

- `/health` on every service (DB-aware) + platform healthcheck.
- Request/response logs with request id; no secrets/PII.
- Error tracking (Sentry) and/or APM (New Relic) if already adopted.
- Queue visibility: Celery worker/beat heartbeats, queue depth, beat misses.
- Deploy markers in logs don't depend on sticky sessions.

---

## 13. Anti-patterns — do not ship these

- Business logic in views/serializers; queries duplicated across endpoints.
- `fetch` in components; hardcoded API origins; runtime-only `NEXT_PUBLIC_*`.
- `CORS_ALLOW_ALL_ORIGINS=True` or `ALLOWED_HOSTS=["*"]` in production.
- SQLite anywhere in the stack.
- Migrations in every worker or every replica.
- `latest` base images/toolchains; unpinned deps.
- Secrets in repo, Dockerfile, build args that ship, or logs.
- Python/Django on Cloudflare Workers Free.
- Root compose file in a repo that `terra` builds as a Dockerfile.
- One mega-image for a monorepo; cross-app imports.
- Dead dispatch tokens / silently ignored notify failures.
- Shadows/gradients where the brand forbids them; ad-hoc colours outside tokens.
- Snapshots instead of behaviour tests; no contract tests for API clients.

---

## 14. Checklists

### New monorepo

- [ ] `apps/web` (+ `apps/admin`), `services/api`, `packages/{ui,api-client,contracts,config,tsconfig}`.
- [ ] pnpm + Turborepo; path-filtered CI; per-app Dockerfiles.
- [ ] `.env.example` at root and per app; secrets in platform stores.
- [ ] `docs/ARCHITECTURE.md`, `TECH_SPEC.md`, `AGENTS.md`.
- [ ] Backend: styleguide layout, `/health`, `/api/v1`, OpenAPI, JWT, Celery, Postgres.
- [ ] Frontend: chosen shape, tokens, shadcn, query client, JWT refresh, headers.
- [ ] Docker: multi-stage, non-root, `PORT`, healthcheck.
- [ ] Deploy: compose in `docker-deploy` or `terra` entry; domains; `.env` on server.
- [ ] CI: validate → build → scan → push → dispatch.
- [ ] Smoke test `/health` through the public hostname.

### New endpoint

- [ ] Model/migration (if needed) + selector + service + serializer + view.
- [ ] Permission/tenant check; tests for success, auth, validation, isolation.
- [ ] OpenAPI updated; FE client/query updated; loading/empty/error states.
- [ ] Pagination/filtering consistent with §5.3.

### New page/screen

- [ ] Route in the correct shell; feature components; `components/ui` untouched.
- [ ] Loading, empty, error, and unauthorized states.
- [ ] Responsive + keyboard + screen-reader pass.
- [ ] No hardcoded API URLs; uses the shared client.

### Release

- [ ] `dev` green; staging smoke passed.
- [ ] `main` merge; migrations reviewed; rollback image identified.
- [ ] Post-deploy: health 200, no 5xx spike, queues/beat healthy.
- [ ] Update `docs/`/`AGENTS.md` if decisions changed.

---

## 15. Reference repos — what to copy

| Repo                       | Copy this                                                                                                                                                             |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `guidewire-frontend`       | Next 16 standalone Docker, Tailwind v4 tokens, shadcn/radix, axios JWT-refresh client, `lib/store` pattern, security headers, Trivy→GHCR→dispatch, staging compose.   |
| `guidewire-admin-frontend` | Static-export/standalone switch (`NEXT_STANDALONE`), Workers Static Assets, `public/_headers`, admin CSP.                                                             |
| `benchmarc-frontend`       | Vite + React Router 7 SPA, Worker `/api` proxy (same-origin), zod envelope client, TanStack Query, RHF+zod, brand-token discipline, chunking.                         |
| `benchmarc-backend`        | Django 6/DRF, styleguide services, OpenAPI, Celery/Redis, S3/MinIO, pgvector, pytest/ruff, Cloud Run entrypoint with migrate retries, `apps/` domain layout.          |
| `noh-school-backend`       | The canonical Django styleguide write-up (views/serializers/services/selectors), tenant scoping, `.env` contract, hardened alpine multi-stage build, staging+prod CI. |
| `megaz-app-backend`        | Legacy-but-instructive Celery worker/beat compose, DO Swarm deploy, dispatch pattern, `python-decouple` env style.                                                    |
| `aza-backend` (adjacent)   | Media serving with `SERVE_MEDIA`, Docker→Swarm delivery, and why Django on Workers Free fails (CPU limit).                                                            |

---

## 16. Cheat sheet

```bash
# Frontend
pnpm install
pnpm --filter web dev
pnpm --filter web lint && pnpm --filter web typecheck && pnpm --filter web test && pnpm --filter web build

# Backend
cd services/api
uv sync
uv run python manage.py check
uv run python manage.py migrate
uv run ruff check . && uv run pytest -q
uv run gunicorn config.wsgi:application --bind 0.0.0.0:${PORT:-8000}

# Docker
docker build -f apps/web/Dockerfile -t ghcr.io/qudra-io/<repo>-web:dev .
docker build -f services/api/Dockerfile -t ghcr.io/qudra-io/<repo>-api:dev .

# Deploy (manual fallback)
gh workflow run aza-backend.yml -R Qudra-IO/docker-deploy -f branch=dev
curl -fsS https://<app>-api-dev.qudra.io/health
```

**Definition of done:** typed, tested, scanned, containerised, deployed through CI, healthy at its
public hostname, with the contract documented and the deploy reproducible from a clean checkout.
