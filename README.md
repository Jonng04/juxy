# Juxy

Juxy is a self-hosted AI gateway and account management dashboard for running multiple AI provider accounts behind one unified API.

It is designed for users who want to manage provider accounts, route model requests, control API access, monitor usage, and operate a private proxy service from a clean web dashboard.

> Juxy is intended for private or internal use. Keep the admin panel protected with HTTPS and a strong admin password.

---

## What Juxy Does

Juxy turns multiple AI provider accounts into a single managed gateway.

Instead of using each provider account separately, you can add them to Juxy, configure routing rules, create API keys for clients, and send requests through one API endpoint.

Juxy helps with:

- managing AI provider accounts in one place
- exposing a unified API gateway
- routing requests across available accounts
- managing API keys and model access
- tracking usage, tokens, errors, and latency
- monitoring provider quota and account health
- configuring custom model aliases and target models
- managing proxy providers for accounts
- viewing operational logs and analytics

---

## Supported Providers

Juxy currently focuses on these provider account types:

- **Kiro**
- **Codex**
- **Antigravity**

Each provider is handled through a provider adapter, allowing Juxy to normalize routing, request forwarding, account checks, model discovery, and usage tracking.

---

## Core Features

### Account Management

Juxy provides a dashboard for managing provider accounts.

You can:

- add and remove accounts
- enable or disable accounts
- check account status
- view account health
- assign routing groups
- set routing weight
- attach proxy configuration
- inspect usage and quota information

### Unified API Gateway

Juxy exposes a single API surface for client tools.

Client applications can send requests to Juxy instead of talking directly to each provider. Juxy selects a suitable account, forwards the request, and records usage data.

This allows multiple accounts to behave like one managed pool.

### Model Routing

Juxy includes a model configuration system.

You can:

- enable or disable models
- create public model aliases
- map public models to provider target models
- configure custom model routes
- group models by provider
- control which models are available to API keys

This makes it easier to expose clean model names to clients while keeping provider-specific model IDs internal.

### API Key Management

Juxy can protect the gateway with internal API keys.

API keys can be used to control who can call the proxy and what they are allowed to use.

Supported controls include:

- active/inactive status
- allowed models
- request tracking
- token usage tracking
- daily token limits
- last-used metadata

### Usage Tracking

Juxy records request activity so you can understand how the gateway is being used.

Tracked data includes:

- request status
- endpoint
- requested model
- target model
- account used
- token usage
- response duration
- error messages
- client/API key identity

### Logs and Analytics

The admin dashboard includes operational views for:

- recent requests
- successful and failed calls
- provider distribution
- model usage
- token usage
- latency
- error details

These pages help you debug routing issues, identify unhealthy accounts, and monitor overall system activity.

### Quota Awareness

Juxy can detect quota and rate-limit related provider errors.

When a provider account appears to be out of quota, Juxy can temporarily avoid routing traffic to the affected account or quota group.

For Antigravity accounts, Juxy handles quota more carefully by separating Gemini models from Claude/GPT-style models, so one quota group does not unnecessarily block all usage.

### Proxy Provider Management

Juxy supports proxy provider records for account networking.

You can store proxy connection details, test proxy status, and assign proxy settings to accounts when needed.

### Telegram Notifications

Juxy can send Telegram alerts for operational events such as:

- provider errors
- quota issues
- request failures
- system warnings

This helps monitor the gateway without keeping the dashboard open all the time.

---

## Admin Dashboard

The frontend dashboard includes these main sections:

- **Dashboard**: system overview, usage charts, provider distribution
- **Accounts**: provider account management
- **Models**: model aliases, provider models, and custom routes
- **API Keys**: internal access control and usage limits
- **Proxy Providers**: proxy configuration management
- **Docs**: connection and API usage notes
- **Logs**: request history and error inspection
- **Settings**: background checks, security, and notifications

---

## Architecture

```mermaid
flowchart LR
  Client[Client Tools] --> Gateway[Juxy API Gateway]
  Dashboard[Admin Dashboard] --> Backend[FastAPI Backend]
  Gateway --> Router[Routing Engine]
  Router --> Kiro[Kiro Accounts]
  Router --> Codex[Codex Accounts]
  Router --> Antigravity[Antigravity Accounts]
  Backend --> DB[(SQLite Database)]
  Backend --> Logs[Usage Logs]
  Backend --> Telegram[Telegram Alerts]
```

---

## Tech Stack

### Backend

- Python
- FastAPI
- Uvicorn
- SQLite
- HTTPX

### Frontend

- React
- TypeScript
- Vite
- Ant Design
- Iconify

### Runtime

- Local Python backend
- Vite development server
- Docker-compatible production setup

---

## Repository Structure

```txt
.
├── core/              # application config, auth, database, startup logic
├── providers/         # provider adapters for Kiro, Codex, Antigravity
├── routes/            # FastAPI route modules
├── services/          # proxy forwarding, usage, notifications, helpers
├── templates/         # public check page templates
├── frontend/          # React admin dashboard
├── scripts/           # utility scripts
├── main.py            # FastAPI entrypoint
├── version.json       # project version metadata
└── README.md
```

---

## Configuration

Juxy is configured through environment variables and admin settings.

Common environment variables:

```env
ENV=production
SSL_VERIFY=true
DB_FILE=/data/pool.db
CORS_ORIGINS=https://admin.example.com
ADMIN_PASSWORD=change-me
ADMIN_TOKEN=change-me
VITE_API_URL=https://api.example.com
```

Provider-specific credentials and OAuth settings may also be configured depending on which providers you use.

---

## Local Development

Backend:

```bash
python main.py
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

---

## API Overview

Juxy exposes backend routes for dashboard management and proxy usage.

Main route groups include:

```txt
/api/accounts
/api/models
/api/api-keys
/api/logs
/api/stats
/api/settings
/api/proxy-providers
/v1
/v1/*
```

The `/v1` routes are used as the external gateway/proxy API.

---

## Data Storage

Juxy stores operational data in SQLite.

Stored data includes:

- accounts
- API keys
- model configuration
- proxy providers
- settings
- request logs
- usage counters

For production usage, keep the database file on persistent storage.

---

## Security Notes

- Use a strong admin password.
- Do not expose the admin dashboard without HTTPS.
- Keep provider tokens, OAuth secrets, and database files private.
- Enable API key protection if the gateway is used by external clients.
- Treat provider accounts as sensitive credentials.

---

## Project Status

Juxy is a private AI gateway and account pool dashboard. Some provider integrations may depend on unofficial or internal provider endpoints, so behavior can change when providers update their APIs.

---

## License

Private/internal project unless a license is published by the repository owner.
