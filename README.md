# CareerPulse

CV and cover-letter generator with job tracking, templates, PDF export, and billing. The self-hosted stack is **Next.js + Postgres**, packaged as Docker images.

For VPS / Nginx / SSL deployment, see [Setup.md](Setup.md). For CI/CD, shared-VPS isolation, and LLM/operator contract details, see [CICD.md](CICD.md).

---

## Prerequisites

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (macOS / Windows) or Docker Engine + [Compose plugin](https://docs.docker.com/compose/install/) (Linux)
- About **4 GB RAM** free — the image build compiles Next.js and the runner includes Chromium for PDF generation
- An [Anthropic API key](https://console.anthropic.com/) for CV / cover-letter generation

Ports **3000** (app) and **5432** (Postgres, local compose only) must be free.

---

## Run the dockerized app locally

This starts **Postgres + the production Next.js image** together. Use this when you want the same stack that ships to the VPS.

### 1. Create `.env.prod`

```bash
cp .env.prod.example .env.prod
```

Edit `.env.prod` and set at least:

| Variable | Notes |
|---|---|
| `NEXT_PUBLIC_APP_URL` | `http://localhost:3000` for local Docker |
| `POSTGRES_PASSWORD` | Any password; compose injects it into `DATABASE_URL` |
| `AUTH_SECRET` | Required for login. Generate with `openssl rand -base64 32` |
| `JWT_SECRET` | Can be the same value as `AUTH_SECRET` |
| `ANTHROPIC_API_KEY` | Required for AI generation |

Google OAuth, Resend, and Paddle Billing can stay empty until you need those features.

`DATABASE_URL` is set by Compose for the app container — you do not need to add it to `.env.prod`.

### 2. Build and start

```bash
docker compose -f docker-compose.dev.yml --env-file .env.prod up --build
```

First build takes several minutes. When it finishes:

- App: [http://localhost:3000](http://localhost:3000)
- Postgres: `localhost:5432` (user/password/db from `.env.prod`)
- Schema and CV/cover-letter templates are applied automatically on the **first** database start

### 3. Check that it is healthy

```bash
curl -s http://localhost:3000/api/health | python3 -m json.tool
```

You want `"status": "ok"` and `database.detail` of `postgres_connected`. If Anthropic is misconfigured, the response is `503` with details in `checks`.

Register a new account at `/register`, then sign in at `/login`.

### Everyday commands

```bash
# Follow logs
docker compose -f docker-compose.dev.yml logs -f

# Stop (keeps database data)
docker compose -f docker-compose.dev.yml down

# Rebuild after changing NEXT_PUBLIC_* vars (they are baked into the client bundle)
docker compose -f docker-compose.dev.yml --env-file .env.prod up --build

# Wipe Postgres + uploads and start clean (re-runs schema.sql + seed.sql)
docker compose -f docker-compose.dev.yml down -v
docker compose -f docker-compose.dev.yml --env-file .env.prod up --build
```

---

## Hybrid development (hot reload)

Use this when you are editing the Next.js app and want fast refresh. Postgres still runs in Docker; the app runs on the host.

**Terminal 1 — database only:**

```bash
docker compose -f docker-compose.dev.yml --env-file .env.prod up db
```

**`.env.local`** (create next to `package.json`):

```
DATABASE_URL=postgresql://careerpulse:careerpulse_dev@localhost:5432/careerpulse
AUTH_SECRET=change-me-to-a-long-random-string
JWT_SECRET=change-me-to-a-long-random-string
NEXT_PUBLIC_APP_URL=http://localhost:3000
ANTHROPIC_API_KEY=your-key
SUPER_ADMIN_EMAILS=you@example.com
UPLOAD_DIR=./data/uploads
```

Match `DATABASE_URL` to `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` in `.env.prod`.

**Important:** `npm run dev` reads `.env.local`, **not** `.env.prod`. Put `SUPER_ADMIN_EMAILS` in both files if you use Docker and local dev.

`UPLOAD_DIR` must be a path the host process can write to. Docker uses `/data/uploads`; that directory does not exist on macOS, so hybrid `npm run dev` should use `./data/uploads`.

After pulling monetization changes, run migrations on an existing database:

```bash
npm run db:migrate
```

**Terminal 2 — Next.js:**

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Do not run the Docker `app` service at the same time — both bind port 3000.

---

## How the Docker files fit together

| File | Role |
|---|---|
| `Dockerfile` | Multi-stage build: Next.js standalone server + Chromium for PDF export |
| `docker-compose.dev.yml` | **Local:** builds the image and runs `app` + `db` |
| `docker-compose.yml` | **Production:** pulls a pre-built GHCR image + Postgres (no build step) |
| `.env.example` / `.env.prod.example` | Variable inventory (no real secrets) |
| `.env.prod` | Runtime secrets on the VPS. Gitignored. Loaded by Compose |
| `db/schema.sql` / `db/seed.sql` | Applied once when the Postgres volume is empty |
| `db/migrations/` | Applied on app start (idempotent) |
| `infra/nginx-careerpulse.conf.example` | Host reverse-proxy example |

`NEXT_PUBLIC_*` values are compiled into the client during `docker build` in CI. Changing them requires a new image. API keys stay out of the image and are injected at container start.

---

## Database migrations

After pulling changes that add tables (e.g. monetization / credits), apply SQL migrations:

```bash
npm run db:migrate
```

Fresh Docker installs apply `db/schema.sql` and `db/seed.sql` automatically.

## AI credits & Super Admin

- New users receive **configurable free AI credits** (default 50) on registration.
- AI features consume credits based on **actual token usage** (input/output rates are admin-configurable).
- **Premium** unlocks premium CV templates, DOCX export, and ATS auto-fix; promo codes upgrade plans without payment. Paid plans are billed through **Paddle**. See [docs/paddle-setup.md](docs/paddle-setup.md) and [docs/paddle-architecture.md](docs/paddle-architecture.md).
- Set `SUPER_ADMIN_EMAILS` in `.env.prod` (comma-separated) to bootstrap Super Admin access, then open `/admin`.

## Local dev accounts & password reset

Local development accounts configured in the local Postgres database:

| Account Type | Email | Password | Role |
|---|---|---|---|
| **Super User** | `oviecse48@gmail.com` | `1234567890` | `super_admin` |
| **Normal User** | `test@example.com` | `1234567890` | `user` |

To reset an existing user's password or create a new user (minimum 8 characters), make sure Postgres is running and run `scripts/reset-password.ts`:

```bash
# Reset or create a normal user
npx tsx scripts/reset-password.ts --email test@example.com --password newpassword123 --role user

# Reset or create a super admin
npx tsx scripts/reset-password.ts --email oviecse48@gmail.com --password newpassword123 --role super_admin
```

The script reads `DATABASE_URL` from `.env.local` automatically (or you can pass `DATABASE_URL=...` inline). Omit `--role` to keep an existing user's current role.

---

## Troubleshooting

**`Bind for 0.0.0.0:3000 failed` or port 5432 in use**  
Stop whatever is already on that port (`npm run dev`, another Postgres, or a leftover container):

```bash
docker compose -f docker-compose.dev.yml down
```

**Container exits immediately**

```bash
docker compose -f docker-compose.dev.yml logs app
```

**Login fails / health reports `auth_secret` not set**  
Set `AUTH_SECRET` in `.env.prod` and recreate the app container (`up --build` again).

**Empty database after you expected seed data**  
Init scripts only run on a new volume. Reset with `down -v`, then `up --build`.

**CV upload fails with “check the cv-uploads bucket”**  
Hybrid `npm run dev` cannot write to Docker’s `/data/uploads`. Set `UPLOAD_DIR=./data/uploads` in `.env.local` and restart the Next.js process.

**PDF export fails**  
Confirm Chromium is in the image:

```bash
docker exec -it careerpulse chromium --version
```

**Out of memory during build**  
Close other apps or give Docker more RAM (Settings → Resources). The VPS path in [Setup.md](Setup.md) also covers building locally and loading the image on the server.

---

## Production

Production branch is **`main`**. GitHub Actions tests, builds the image, pushes it to **GHCR**, then SSHs to the VPS and runs `docker compose pull` + `up -d` (the VPS does not compile the app).

The VPS reverse proxy should terminate HTTPS and forward to `127.0.0.1:3000`. Postgres is not published.

Full VPS, Nginx, SSL, CI/CD secrets, backup, and rollback: **[Setup.md](Setup.md)**. Pipeline and shared-VPS contract: **[CICD.md](CICD.md)**.
