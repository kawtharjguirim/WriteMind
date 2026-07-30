# WriteMind AI

**Your intelligent AI writing workspace** — an all-in-one platform that combines a rich-text editor, an AI writing assistant, an AI humanizer, an AI detector, and a personal knowledge base (RAG) with source citations, built on a real, working full-stack foundation.

WriteMind AI is a Next.js + FastAPI monorepo. It started as a product spec for a "next-generation AI writing platform" and was built incrementally, feature by feature, with every module actually implemented, run, and tested end-to-end — not just scaffolded. Where a feature relies on heuristics instead of a real model (documented explicitly below), that's a deliberate, honest design choice with a clear upgrade path, not a placeholder pretending to be finished.

```
writemind-ai/
├── backend/     FastAPI + SQLite/Postgres, JWT + OAuth auth, all business logic
└── frontend/    Next.js 14 (App Router) + TypeScript + Tailwind
```

---

## Features

### Auth
- Email/password with JWT, bcrypt-hashed passwords
- Google and GitHub OAuth (full authorization-code flow, account linking by email)
- Editable profile

### Editor
- Rich-text editing (Tiptap): bold/italic/underline, headings, lists, blockquotes, code blocks, links, tables, images, and LaTeX formulas (KaTeX)
- Debounced autosave
- A real AI assistant panel: continue writing, improve, simplify, shorten, expand, summarize, fix grammar, change tone (professional/casual/academic), and translate into 9 languages
- Real comments (stored per document, not mocked)
- Honest edit history (real created/last-edited timestamps — no fabricated version list)
- Export to PDF, Markdown, or `.txt`
- Public read-only share links (`/share/[token]`), no login required to view
- Document list with search, inline rename, and delete

### Knowledge Base (RAG)
- Upload `.txt`, `.md`, `.csv`, `.pdf`, `.pptx`, `.docx` — real text extraction for every format (via `pypdf`, `python-pptx`, `python-docx`)
- Chunking + keyword-based retrieval, with pinned sources getting a real relevance boost
- Ask questions and get answers with citations back to the source file
- Rename, pin, and delete sources; breakdown-by-type panel

### Humanizer & AI Detector
- Rewrite AI-sounding text to read naturally, with before/after scores
- Estimate how likely a text is AI-generated, with flagged passages and an explanatory report
- Heuristic by default (burstiness, vocabulary richness, repetition) — upgrades automatically to real LLM-generated output the moment a Groq API key is configured, with automatic fallback if the call fails

### Dashboard & Analytics
- Live stats pulled from your actual documents and knowledge base — no fabricated charts or demo numbers

### Everything else
- Dark/light-ready design system (white + "diamond green" palette)
- Settings, billing UI shell

---

## Tech stack

**Backend:** FastAPI, SQLAlchemy, Pydantic, SQLite (dev) / Postgres-ready, JWT (`python-jose`), `passlib`/`bcrypt`, `httpx` (OAuth + Groq calls), `pypdf` / `python-pptx` / `python-docx` (file parsing), Groq SDK. Dependency management via [`uv`](https://docs.astral.sh/uv/).

**Frontend:** Next.js 14 (App Router), TypeScript, Tailwind CSS, Tiptap (rich-text editor), `lucide-react`, `turndown` (HTML→Markdown), `jspdf` + `html2canvas` (PDF export).

---

## Getting started

### 1. Backend

```bash
cd backend
curl -LsSf https://astral.sh/uv/install.sh | sh   # if you don't have uv yet
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

API docs: `http://localhost:8000/docs`. See [`backend/README.md`](./backend/README.md) for the full endpoint list, environment variables (OAuth setup, Groq key), and architecture notes.

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:3000`. See [`frontend/README.md`](./frontend/README.md) for the full page/component breakdown.

### 3. Optional: enable real LLM output

Without a Groq key, the Humanizer, Detector, Knowledge Base Q&A, and Editor AI Assistant all run on local heuristics — genuinely functional, no external dependency required to try the app. Add a free key from [console.groq.com](https://console.groq.com/keys) to `backend/.env` (`GROQ_API_KEY=...`) to upgrade them to real generated output automatically, with no other code changes.

---

## Design philosophy

A few principles that shaped every module in this repo:

- **No fake data.** Dashboards and analytics show real numbers computed from the actual database, never hardcoded demo values.
- **No fake AI.** Where a feature isn't backed by a real model (the default heuristic mode for Humanizer/Detector/RAG), that's stated plainly in the code and the docs — never dressed up to look like a live AI pipeline.
- **Graceful degradation.** Every LLM-backed feature has a tested fallback path if the API key is missing or the call fails, so the app never crashes or lies about what happened.
- **Every feature in this README was actually run and tested**, not just written — see the "Known simplifications" sections in each sub-README for exactly where the honest edges are (e.g., PDF export renders as an image rather than selectable text; the RAG search is keyword-based, not semantic; Templates/Team/Billing pages aren't built yet).

## License

Not yet decided — add a `LICENSE` file before making this repository public if you intend to open-source it.
