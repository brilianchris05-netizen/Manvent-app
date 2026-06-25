# ManVent

Anonymous peer support platform. Talk to a certified listener or get certified and earn helping others.

## Architecture

```
manvent-app/
  backend/         Express.js API + WebSocket server
    src/
      config/      Database, Stripe, crisis resources
      middleware/  Auth (JWT), free trial, rate limiting
      models/      Sequelize models (User, Conversation, Message, etc.)
      routes/      REST endpoints
      services/    AI (Anthropic), rewards
      utils/       JWT, encryption, retention cleanup
      websocket/   Socket.io real-time messaging
  frontend/        Single-page vanilla JS/HTML/CSS app
    index.html     Complete frontend (served by Express)
```

## Quick Start

```bash
cd backend
cp .env.example .env          # Edit with your secrets
npm install
npm run dev                   # Starts on port 3000
```

Open `http://localhost:3000` in your browser.

## Key Features

- **Dual-role accounts** — one account can be both a venter and a certified listener
- **Flat-rate pricing** — $12-$35 per session, locked at booking, never metered
- **7-day free trial** — 3 text sessions/day, no credit card required
- **End-to-end encryption** — AES-256-GCM per-conversation symmetric keys
- **AI coaching** — optional Claude-powered suggestions for listeners (never auto-sent)
- **Risk detection** — deterministic keyword matching + optional AI augmentation
- **Crisis resources** — always accessible, unthrottled, no auth required
- **72-hour message retention** — auto-deleted for privacy
- **Certification training** — 6-module curriculum before listeners can earn
- **Stripe Connect** — direct payouts to listeners (80/20 split)
- **Momentum rewards** — points tied to actual revenue, redeemable for session credits

## Environment Variables

See `backend/.env.example` for the full list. Key ones:

| Variable | Required | Notes |
|----------|----------|-------|
| `JWT_ACCESS_SECRET` | Yes | Generate with `openssl rand -hex 32` |
| `JWT_REFRESH_SECRET` | Yes | Generate with `openssl rand -hex 32` |
| `STRIPE_SECRET_KEY` | No | Leave empty to run without payments |
| `ANTHROPIC_API_KEY` | No | Leave empty for safe degradation (no AI features) |

## API Overview

All endpoints under `/api/v1/`:

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/health` | No | Health check |
| GET | `/crisis/resources` | No | Crisis hotlines by region |
| POST | `/crisis/check` | No | Check text for risk signals |
| POST | `/auth/register` | No | Create account |
| POST | `/auth/login` | No | Login, get JWT |
| POST | `/auth/refresh` | No | Refresh access token |
| GET | `/profiles/listeners` | Yes | Browse certified listeners |
| GET | `/profiles/listeners/:id` | Yes | Listener detail |
| POST | `/conversations/book` | Yes | Book a session |
| POST | `/ai/coach` | Yes | Get AI coaching suggestions |
| POST | `/matching/find` | Yes | AI-powered listener matching |

## Frontend

The frontend runs as a progressive single-page app served directly by Express.
It connects to the backend API and gracefully falls back to demo mode when
the backend is unreachable (e.g. when opened as a standalone HTML file).

## Development

```bash
npm run dev       # Start with nodemon (auto-restart on changes)
npm run lint      # ESLint check
npm run lint:fix  # Auto-fix lint issues
npm run seed      # Seed demo data
```

## Production

```bash
NODE_ENV=production npm start
```

In production mode, the app serves the frontend statically and connects to
PostgreSQL instead of SQLite. Set `DB_DIALECT=postgres` and provide
`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`.
