# WriteMind AI — Frontend (Next.js)

Standalone Next.js 14 app (App Router, TypeScript, Tailwind). Talks to the
WriteMind AI backend over HTTP — it doesn't share a runtime, a database, or
a repo with it. Point `NEXT_PUBLIC_API_URL` at wherever that backend lives.

## Setup

```bash
npm install
cp .env.local.example .env.local
npm run dev
```

Open `http://localhost:3000`.

## Configuration (`.env.local`)

| Variable | Default | Notes |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Base URL of the backend API |

Set this to your deployed backend's URL in production (e.g.
`https://api.writemind.ai`).

## What's implemented

- **Auth pages** (`/login`, `/register`) — email/password, plus "Continue
  with Google" / "Continue with GitHub" buttons (shown only if the backend
  reports that provider as configured — see `GET /api/auth/oauth/providers`)
- **OAuth callback** (`/oauth/callback`) — reads the token the backend
  attaches after a successful Google/GitHub sign-in, stores it, redirects
  to `/dashboard`
- **Dashboard** — live stats, recent documents, recent activity
- **Editor** (`/editor`, `/editor/[id]`) — document list, create, debounced
  autosave, delete
- **Humanizer** (`/humanizer`) — before/after comparison, score, metrics
- **AI Detector** (`/detector`) — flagged passages, score, explanatory report

## Project structure

```
app/
├── layout.tsx                     Root layout, fonts, AuthProvider
├── page.tsx                       Landing page
├── login/page.tsx
├── register/page.tsx
├── oauth/callback/page.tsx        Handles the redirect back from the backend after OAuth
└── (dashboard)/
    ├── layout.tsx                 Auth guard + sidebar shell
    ├── dashboard/page.tsx
    ├── editor/page.tsx            Document list
    ├── editor/[id]/page.tsx       Document editor with autosave
    ├── humanizer/page.tsx
    └── detector/page.tsx
lib/
├── api.ts                         Typed fetch client for the backend
└── auth-context.tsx               React context: token + user (localStorage)
components/
├── Sidebar.tsx
├── StatCard.tsx
├── ScoreGauge.tsx
├── MetricRow.tsx
├── BrandIcons.tsx                 Google / GitHub icons for the OAuth buttons
└── DocumentList.tsx
```

## Known simplifications (fine for dev, revisit before production)

- **Token storage**: JWT kept in `localStorage` — simple, but vulnerable to
  XSS. For production, prefer an httpOnly cookie set by the backend and
  Next.js middleware for route protection instead of the client-side check
  in `(dashboard)/layout.tsx`.
- **Editor**: plain `<textarea>`, not rich-text yet (Tiptap/Lexical would
  slot in without changing the autosave/CRUD logic).
- **Knowledge Base**: sidebar link exists but the page isn't built yet.
