# SYNAPTIX — Interactive Knowledge Graph Platform

SYNAPTIX transforms unstructured text into a canonical, evidence-backed knowledge graph with dual visualization modes (Immersive Galaxy Mode and Precise Network Mode), transformation choreography, and graph analytics.

> **Note:** The original static prototype is preserved in [`synaptix-v2/`](./synaptix-v2/).

---

## Repository Structure (Phase 1 Foundation)

```text
SYNAPTIX/
├── backend/                  # FastAPI + spaCy (en_core_web_sm) + NetworkX
│   ├── app/
│   │   ├── data/             # Curated sample datasets
│   │   ├── graph/            # NetworkX centrality, clustering & pathfinding
│   │   ├── nlp/              # spaCy entity, relation & evidence extraction
│   │   ├── main.py           # FastAPI endpoints (/api/health, /api/ingest, /api/samples, /api/path)
│   │   └── schemas.py        # Canonical Pydantic models
│   ├── tests/                # pytest test suite
│   └── requirements.txt
├── frontend/                 # React + Vite + TypeScript foundation
│   ├── src/
│   │   ├── data/             # Offline fallback sample graph
│   │   ├── services/         # Typed API client
│   │   ├── types/            # Canonical TypeScript KnowledgeGraph contract
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   └── vite.config.ts        # Proxies /api -> http://127.0.0.1:8000
└── synaptix-v2/              # Original standalone HTML prototype (untouched)
```

---

## Backend Setup & Run Commands

From the repository root (`SYNAPTIX/`):

```powershell
# 1. Create and activate virtual environment (Windows PowerShell)
python -m venv backend\.venv
backend\.venv\Scripts\Activate.ps1

# 2. Install Python dependencies and spaCy English model
pip install -r backend\requirements.txt
python -m spacy download en_core_web_sm

# 3. Start the FastAPI server
cd backend
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### API Endpoints

- `GET /api/health` — Returns service health, spaCy model load status, and NetworkX version.
- `GET /api/samples` — Lists built-in sample intelligence datasets.
- `GET /api/samples/{sample_key}` — Returns a full `KnowledgeGraph` for a sample dataset.
- `POST /api/ingest` — Extracts entities, sentence offsets, evidence-backed relationships, clusters, and NetworkX metrics from input text.
- `POST /api/path` — Computes the highest-confidence shortest path between two nodes.

### Backend Tests

```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

---

## Frontend Setup & Run Commands

From `frontend/`:

```powershell
# 1. Install dependencies
npm install

# 2. Run typecheck
npm run typecheck

# 3. Start Vite dev server (http://localhost:5173)
npm run dev

# 4. Production build check
npm run build
```
