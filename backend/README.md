# WriteMind AI — Backend (FastAPI)

Standalone FastAPI service: auth (email/password JWT + Google/GitHub OAuth),
documents (editor CRUD), and the humanizer/detector analysis endpoints.
Talks to a `writemind.db` SQLite file by default — swap `DATABASE_URL` for
Postgres when you're ready.

This backend is deployed and run independently from the frontend — it's a
separate project on its own. Any frontend (this repo's Next.js app, a mobile
app, another client) just needs its base URL and to send a Bearer token.

## Setup

Dependencies are managed with [uv](https://docs.astral.sh/uv/):

```bash
curl -LsSf https://astral.sh/uv/install.sh | sh   # if you don't have uv yet

uv sync
cp .env.example .env
uv run uvicorn app.main:app --reload --port 8000
```

<details>
<summary>Prefer plain pip?</summary>

```bash
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --reload --port 8000
```
</details>

The API is now on `http://localhost:8000`. Swagger docs: `http://localhost:8000/docs`.

## Configuration (`.env`)

| Variable | Default | Notes |
|---|---|---|
| `DATABASE_URL` | `sqlite:///./writemind.db` | Swap for a Postgres URL in production |
| `SECRET_KEY` | — | Generate with `python -c "import secrets; print(secrets.token_urlsafe(32))"` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | `1440` | JWT lifetime |
| `CORS_ORIGINS` | `http://localhost:3000` | Comma-separated list of allowed frontend origins |
| `BACKEND_BASE_URL` | `http://localhost:8000` | This backend's own public URL — used to build OAuth callback URLs |
| `FRONTEND_URL` | `http://localhost:3000` | Where to redirect after a successful OAuth login |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | — | See below |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | — | See below |

**Update `CORS_ORIGINS`** to match wherever your frontend is actually
deployed (e.g. `https://app.writemind.ai`), or the browser will block
requests.

## Setting up Google / GitHub OAuth

Both providers are optional — `GET /api/auth/oauth/providers` reports which
ones are configured, and the frontend only shows the corresponding button.
Leave the client ID/secret blank to skip a provider.

**Google:**
1. [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials)
2. Create Credentials → OAuth client ID → Web application
3. Authorized redirect URI: `{BACKEND_BASE_URL}/api/auth/oauth/google/callback`
   (locally: `http://localhost:8000/api/auth/oauth/google/callback`)
4. Copy the client ID/secret into `.env`

**GitHub:**
1. [GitHub → Settings → Developer settings → OAuth Apps → New OAuth App](https://github.com/settings/developers)
2. Authorization callback URL: `{BACKEND_BASE_URL}/api/auth/oauth/github/callback`
   (locally: `http://localhost:8000/api/auth/oauth/github/callback`)
3. Copy the client ID/secret into `.env`

**How the flow works** (`app/services/oauth.py`, `app/api/routes/oauth.py`):
1. Frontend links to `GET /api/auth/oauth/{provider}/login` (a real browser
   navigation, not a fetch call)
2. Backend sets a short-lived `oauth_state` cookie and redirects to the
   provider's consent screen
3. Provider redirects back to `GET /api/auth/oauth/{provider}/callback`
   with a `code` and `state`
4. Backend checks `state` against the cookie (CSRF protection), exchanges
   the code for the provider's access token, fetches the profile (email,
   name, avatar)
5. Backend finds-or-creates a `User` by email — if an account with that
   email already exists (e.g. signed up with a password), the OAuth
   identity is **linked** to it rather than creating a duplicate
6. Backend issues its own JWT and redirects to
   `{FRONTEND_URL}/oauth/callback?token=...`, where the frontend stores it
   the same way it would after a normal login

This was tested end-to-end short of the parts that require real Google/
GitHub credentials (which aren't available in a dev sandbox): the redirect
URLs, state-cookie CSRF check, and the find-or-create/account-linking logic
were all exercised directly and confirmed correct — see the "Known
simplifications" note below on what to double-check once you plug in real
credentials.

## Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | — | Create an account, returns a JWT |
| POST | `/api/auth/login` | — | Log in, returns a JWT |
| GET | `/api/auth/me` | Bearer | Current user profile |
| GET | `/api/auth/oauth/providers` | — | Which OAuth providers are configured |
| GET | `/api/auth/oauth/{provider}/login` | — | Redirects to the provider's consent screen |
| GET | `/api/auth/oauth/{provider}/callback` | — | Provider redirects here; issues a JWT and redirects to the frontend |
| GET | `/api/documents` | Bearer | List your documents |
| POST | `/api/documents` | Bearer | Create a document |
| GET | `/api/documents/{id}` | Bearer | Get a document (with content) |
| PATCH | `/api/documents/{id}` | Bearer | Update title/content/status (autosave) |
| DELETE | `/api/documents/{id}` | Bearer | Delete a document |
| GET | `/api/dashboard/summary` | Bearer | Aggregated stats + recent activity |
| POST | `/api/humanize` | Bearer | Rewrite text, before/after score |
| POST | `/api/detect` | Bearer | AI-probability score + flagged sentences |
| GET | `/api/health` | — | Health check |

## Project structure

```
app/
├── core/
│   ├── config.py      Settings (reads .env via pydantic-settings)
│   └── security.py    Password hashing (bcrypt) + JWT creation/decoding
├── db/
│   ├── database.py    SQLAlchemy engine/session setup
│   └── models.py      User (with optional password + optional OAuth identity), Document, Activity
├── services/
│   ├── text_metrics.py   Sentence/vocabulary/repetition statistics
│   ├── ai_provider.py     Humanize/detect interface + heuristic implementation
│   └── oauth.py           Google/GitHub authorize URL, token exchange, profile fetch
├── schemas/            Pydantic request/response models
├── api/
│   ├── deps.py         get_current_user dependency
│   └── routes/          auth.py, oauth.py, documents.py, analysis.py, dashboard.py
└── main.py             FastAPI app, CORS, router registration
```

## Known simplifications (fine for dev, revisit before production)

- **Auth**: email/password + Google/GitHub OAuth. No refresh tokens yet
  (JWTs just expire after `ACCESS_TOKEN_EXPIRE_MINUTES` and force a
  re-login), no MFA.
- **OAuth testing caveat**: the redirect URLs, CSRF state check, and
  account find-or-create/linking logic are all real and were tested
  directly. What *wasn't* tested here (no sandbox access to
  `accounts.google.com` / `api.github.com`, no real client secrets) is the
  actual token exchange and profile fetch against the live provider APIs —
  double-check those once you add real credentials, ideally with one test
  login per provider before shipping.
- **Demo data seeding**: every new registration seeds a few demo documents
  (`_seed_demo_data` in `app/api/routes/auth.py`) — remove before production.
- **Migrations**: tables are created with `Base.metadata.create_all()` on
  startup. Move to Alembic once the schema stabilizes or you switch to Postgres.
- **Humanizer/Detector**: heuristic (`HeuristicAIProvider`), not LLM-backed yet.

