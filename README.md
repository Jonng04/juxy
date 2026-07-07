# Kiro Account Pool

Kiro Account Pool is a self-hosted AI account pool and OpenAI-compatible proxy dashboard.

It helps you manage multiple provider accounts, expose a single API endpoint, apply API key limits, track usage, and operate a small admin panel for Kiro (AWS), Codex, and Antigravity accounts.

> Built for private/internal deployment. Do not expose the admin dashboard without HTTPS and a strong admin password.

---

## Table of Contents

- [What This Project Does](#what-this-project-does)
- [Main Features](#main-features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Repository Structure](#repository-structure)
- [Environment Variables](#environment-variables)
- [Local Development](#local-development)
- [Docker Deployment](#docker-deployment)
- [VPS Deployment With Two Domains](#vps-deployment-with-two-domains)
- [Admin Security](#admin-security)
- [API Proxy Usage](#api-proxy-usage)
- [Database](#database)
- [Provider Notes](#provider-notes)
- [Operations](#operations)
- [Troubleshooting](#troubleshooting)
- [Production Checklist](#production-checklist)

---

## What This Project Does

This project provides:

1. A FastAPI backend that acts as an account pool and API proxy.
2. A React admin dashboard for account/model/API key management.
3. OpenAI-compatible endpoints under `/v1` for client integrations.
4. Usage accounting, provider/account stats, model routing, and dashboard analytics.
5. Docker Compose files for deployment on a VPS.

Typical deployment:

```txt
Client / OpenAI SDK
        |
        v
https://abc.com/v1/*  -> FastAPI backend -> selected provider account

Admin browser
        |
        v
https://admin.abc.com -> React dashboard -> https://abc.com admin APIs
```

---

## Main Features

### Account Pool

- Manage Kiro (AWS) accounts.
- Manage Codex accounts.
- Manage Antigravity accounts.
- Enable/disable accounts.
- Check plans/quotas.
- Track requests and token usage per account.

### API Key Management

- Create and delete API keys.
- Set request/token limits.
- Restrict allowed models per API key.
- Track API key usage.

### Model Management

- Live model list.
- Custom model mapping.
- Provider-specific model routing.
- Model connectivity testing.
- Antigravity model support.

### Dashboard Analytics

- System performance cards.
- Provider distribution.
- Top model usage.
- Request/token history.
- Provider/account stats.

### Admin Protection

- Admin login page.
- Admin password from `.env`.
- Admin API token from `.env`.
- Auto logout on `401`.
- Logout button in sidebar.

### Docker Ready

- Backend Dockerfile.
- Frontend Dockerfile.
- Docker Compose setup.
- Docker volume for a fresh deployment database.

---

## Architecture

```txt
kiro-account-pool/
├─ main.py                    # FastAPI entrypoint
├─ core/                      # DB, settings, env helpers, proxy manager
├─ providers/                 # Provider adapters: Kiro, Codex, Antigravity
├─ routes/                    # FastAPI route modules
├─ services/                  # Proxy forwarding, usage logging, model services
├─ frontend/                  # React + Vite admin dashboard
├─ Dockerfile                 # Backend Docker image
├─ docker-compose.yml         # Backend + frontend deployment
├─ requirements.txt           # Backend dependencies
└─ .env.example               # Deployment env template
```

Runtime components:

```txt
frontend container  -> Nginx serves React build on 127.0.0.1:8080
backend container   -> Uvicorn/FastAPI on 127.0.0.1:5000
Docker volume       -> /data/pool.db
External Nginx      -> HTTPS + domain routing
```

---

## Tech Stack

### Backend

- Python
- FastAPI
- Uvicorn
- SQLite
- HTTPX
- python-dotenv

### Frontend

- React
- Vite
- TypeScript
- Ant Design
- Tailwind CSS
- Zustand
- Recharts
- Iconify

### Deployment

- Docker
- Docker Compose
- Nginx reverse proxy
- Let's Encrypt / Certbot for HTTPS

---

## Repository Structure

### Backend

```txt
main.py
```

FastAPI app entrypoint. Registers routers, CORS, admin auth middleware, and background loops.

```txt
core/database.py
```

SQLite JSON-store database helper. Creates tables automatically on startup.

```txt
core/env.py
```

Required environment variable helper, currently used for `SSL_VERIFY`.

```txt
core/proxy_manager.py
```

Proxy provider management and account proxy helpers.

```txt
providers/
```

Provider-specific adapters.

```txt
routes/
```

API route modules for accounts, proxy, OAuth, logs, analytics, etc.

```txt
services/
```

Proxy forwarding, usage logging, model testing, and API key logic.

### Frontend

```txt
frontend/src/pages/
```

Top-level dashboard pages.

```txt
frontend/src/features/accounts/
```

Kiro, Codex, Antigravity account UI.

```txt
frontend/src/lib/api.ts
```

Frontend API URL and global fetch interceptor for admin token injection and 401 logout.

```txt
frontend/public/brand/
```

Provider logos.

---

## Environment Variables

### Backend `.env`

Create from template:

```bash
cp .env.example .env
```

Example for production with two domains:

```env
ENV=production
SSL_VERIFY=true
DB_FILE=/data/pool.db

CORS_ORIGINS=https://admin.abc.com
ADMIN_PASSWORD=change-me-strong-password
ADMIN_TOKEN=generate-a-long-random-token

VITE_API_URL=https://abc.com
```

| Variable | Required | Used By | Description |
|---|---:|---|---|
| `ENV` | Yes | Backend | Use `production` on VPS. Disables dev reload if running `python main.py`. |
| `SSL_VERIFY` | Yes | Backend | `true` in production. Controls TLS certificate verification for outbound HTTPX calls. |
| `DB_FILE` | Yes for Docker | Backend | SQLite path. Docker uses `/data/pool.db`. |
| `CORS_ORIGINS` | Yes | Backend | Comma-separated allowed frontend origins. Example: `https://admin.abc.com`. |
| `ADMIN_PASSWORD` | Yes | Backend | Password for dashboard login. Use a strong password. |
| `ADMIN_TOKEN` | Yes in Docker | Backend | Admin session token. Generate once and keep stable. |
| `VITE_API_URL` | Yes for frontend build | Frontend build | Public backend URL used by the browser. Example: `https://abc.com`. |

### Why `VITE_API_URL`?

Vite only exposes environment variables prefixed with `VITE_` to browser code.

This is intentional to avoid leaking backend secrets.

Do not create variables like:

```env
VITE_ADMIN_PASSWORD=...
VITE_ADMIN_TOKEN=...
```

Those would be public in the browser bundle.

---

## Local Development

### Backend

```bash
python -m venv .venv
.venv\Scripts\activate  # Windows
pip install -r requirements.txt
python main.py
```

Backend default URL:

```txt
http://localhost:5000
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend default URL:

```txt
http://localhost:5173
```

Local frontend env:

```env
VITE_API_URL=http://localhost:5000
```

---

## Docker Deployment

### Files

- `Dockerfile` builds backend image.
- `frontend/Dockerfile` builds frontend and serves it with Nginx.
- `frontend/nginx.conf` serves the SPA.
- `docker-compose.yml` runs backend + frontend.
- `.dockerignore` avoids copying local DB, env, node_modules, and temp folders.

### Start

```bash
cp .env.example .env
nano .env

docker compose up -d --build
```

### View logs

```bash
docker compose logs -f
```

### Stop

```bash
docker compose down
```

### Restart

```bash
docker compose restart
```

### Update

```bash
git pull
docker compose up -d --build
```

### Database volume

Docker uses a new database at:

```txt
/data/pool.db
```

Backed by Docker volume:

```yaml
kiro_pool_data:/data
```

This means rebuilding containers will not delete the DB.

To reset to a fresh DB:

```bash
docker compose down -v
docker compose up -d --build
```

> Warning: `down -v` deletes Docker volumes and all app data.

---

## VPS Deployment With Two Domains

Target:

```txt
Backend:  https://abc.com
Frontend: https://admin.abc.com
```

Docker Compose exposes containers only to localhost:

```txt
backend  -> 127.0.0.1:5000
frontend -> 127.0.0.1:8080
```

Nginx then exposes domains publicly.

### DNS

Create records:

```txt
A abc.com       -> VPS_IP
A admin.abc.com -> VPS_IP
```

### Nginx config

Create:

```bash
nano /etc/nginx/sites-available/kiro-pool
```

```nginx
server {
    listen 80;
    server_name abc.com;

    location / {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        proxy_buffering off;
        proxy_read_timeout 3600;
        proxy_send_timeout 3600;
    }
}

server {
    listen 80;
    server_name admin.abc.com;

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_http_version 1.1;

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Enable:

```bash
ln -s /etc/nginx/sites-available/kiro-pool /etc/nginx/sites-enabled/kiro-pool
nginx -t
systemctl reload nginx
```

### HTTPS

```bash
apt install -y certbot python3-certbot-nginx
certbot --nginx -d abc.com -d admin.abc.com
```

### Production env example

```env
ENV=production
SSL_VERIFY=true
DB_FILE=/data/pool.db
CORS_ORIGINS=https://admin.abc.com
ADMIN_PASSWORD=your-strong-password
ADMIN_TOKEN=your-long-random-token
VITE_API_URL=https://abc.com
```

Generate token:

```bash
openssl rand -base64 48
```

---

## Admin Security

Admin dashboard login uses:

- `ADMIN_PASSWORD` for login.
- `ADMIN_TOKEN` for authenticated admin API calls.
- Frontend stores the token in browser `localStorage`.
- Backend checks the `x-admin-token` header for protected admin routes.

Public proxy endpoints under `/v1` remain usable by API clients with API keys.

Security guidance:

- Always use HTTPS.
- Use a strong `ADMIN_PASSWORD`.
- Set a stable random `ADMIN_TOKEN` in production.
- Do not commit `.env`.
- Do not expose backend container port directly; keep it bound to `127.0.0.1` and proxy through Nginx.

---

## API Proxy Usage

Set OpenAI-compatible base URL to:

```txt
https://abc.com/v1
```

Use API keys created in the dashboard.

Example curl:

```bash
curl https://abc.com/v1/chat/completions \
  -H "Authorization: Bearer YOUR_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "model": "your-model-id",
    "messages": [{"role": "user", "content": "Hello"}]
  }'
```

Health check:

```bash
curl https://abc.com/v1
```

Expected:

```json
{
  "status": "ok",
  "uptime": 123,
  "version": "..."
}
```

---

## Database

The app uses SQLite.

Tables are created automatically on startup:

- `accounts`
- `api_keys`
- `proxy_providers`
- `usage_stats`
- `models`
- `custom_models`

Most records use a JSON-store layout:

```sql
id TEXT PRIMARY KEY,
data TEXT
```

This keeps the schema flexible and avoids heavy migrations while the data model changes quickly.

Docker production DB:

```txt
/data/pool.db
```

Local DB:

```txt
pool.db
```

Backup Docker DB:

```bash
docker compose exec backend cp /data/pool.db /data/pool.db.backup
```

Or copy from volume using a temporary container.

---

## Provider Notes

### Kiro (AWS)

Kiro accounts are managed through the dashboard and proxied through the backend provider adapter.

### Codex

Codex accounts support OAuth and usage refresh logic.

### Antigravity

Antigravity account login uses Google/Cloud Code Assist flow.

Make sure the OAuth callback flow works in your deployment model. If it depends on local browser or port behavior, test it after deploy.

---

## Operations

### Docker status

```bash
docker compose ps
```

### Logs

```bash
docker compose logs -f backend
docker compose logs -f frontend
```

### Rebuild frontend only

```bash
docker compose build frontend
docker compose up -d frontend
```

### Rebuild backend only

```bash
docker compose build backend
docker compose up -d backend
```

### Restart all

```bash
docker compose restart
```

### Reset fresh database

```bash
docker compose down -v
docker compose up -d --build
```

---

## Troubleshooting

### CORS error

Check backend `.env`:

```env
CORS_ORIGINS=https://admin.abc.com
```

No trailing slash.

Wrong:

```env
CORS_ORIGINS=https://admin.abc.com/
```

Right:

```env
CORS_ORIGINS=https://admin.abc.com
```

### Frontend calls localhost in production

Check frontend build env:

```env
VITE_API_URL=https://abc.com
```

Rebuild frontend after changing it:

```bash
docker compose up -d --build frontend
```

### Admin logs out immediately

Check:

- `ADMIN_TOKEN` in backend `.env` is stable.
- Browser token may be old; log in again.
- Backend container was recreated with a different token if `ADMIN_TOKEN` was omitted.

### HTTPS mixed content

If frontend is HTTPS, backend must also be HTTPS.

Wrong:

```env
VITE_API_URL=http://abc.com
```

Right:

```env
VITE_API_URL=https://abc.com
```

### Port already in use

Check:

```bash
ss -tulpn | grep -E ':5000|:8080'
```

Stop conflicting service or change compose ports.

---

## Production Checklist

Before going live:

- [ ] DNS points to VPS:
  - [ ] `abc.com`
  - [ ] `admin.abc.com`
- [ ] Docker installed.
- [ ] Nginx installed.
- [ ] `.env` created from `.env.example`.
- [ ] `ENV=production`.
- [ ] `SSL_VERIFY=true`.
- [ ] Strong `ADMIN_PASSWORD`.
- [ ] Stable random `ADMIN_TOKEN`.
- [ ] `CORS_ORIGINS=https://admin.abc.com`.
- [ ] `VITE_API_URL=https://abc.com`.
- [ ] `docker compose up -d --build` runs successfully.
- [ ] Nginx routes:
  - [ ] `abc.com -> 127.0.0.1:5000`
  - [ ] `admin.abc.com -> 127.0.0.1:8080`
- [ ] HTTPS certificates installed.
- [ ] `https://abc.com/v1` returns status OK.
- [ ] `https://admin.abc.com` opens dashboard.
- [ ] Admin login works.
- [ ] Add one provider account and test a model.
- [ ] Create API key and test `/v1/chat/completions`.
- [ ] Confirm `pool.db` is not committed to git.

---

## License

Private/internal project. Add a license file if you plan to publish this repository.
