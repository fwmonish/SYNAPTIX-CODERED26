# SYNAPTIX — Developer & AI Handover Guide (Phase 2 Complete)

## 1. Project Purpose & Product Vision

**SYNAPTIX** is an interactive knowledge graph generation and visualization platform built for **CODERED '26** that transforms unstructured text and documents into a canonical, evidence-backed network of entities, candidate relationships, community clusters, and verifiable source quotations.

> **Original Prototype Preserved:** The original standalone HTML prototype is preserved untouched in [`synaptix-v2/`](./synaptix-v2/). Do not delete or overwrite it.

---

## 2. Project Status & Phase Completion History

All Phase 1 and Phase 2 engineering milestones are complete and checkpointed on `main`:

| Phase | Commit | Summary |
| :--- | :--- | :--- |
| **Phase 1** | `e0c4f04` | Canonical `KnowledgeGraph` schema (`v1.0.0`), FastAPI + spaCy + NetworkX engine, sample corpora, offline fallback, 6 backend tests. |
| **Phase 2A** | `bd8bdff` | React 19 compatible dependencies (`zustand`, `three`, `@react-three/fiber v9`, `@react-three/drei v10`, `d3-*`, `framer-motion v12`, `lucide-react`, `pypdf`, `python-multipart`), design tokens, unified palette, shared Zustand store. |
| **Phase 2B** | `81b0abb` | Backend `POST /api/ingest/pdf` (`pypdf`) + 2 PDF pytest suites, cinematic landing page, multi-mode Ingestion Console (paste, `.txt`, `.md`, `.pdf`, samples). |
| **Phase 2C** | `95a3027` | Truthful post-response 6-stage Text-to-Universe choreography derived from actual `KnowledgeGraph` data, with Skip, Replay, and reduced-motion support. |
| **Phase 2D** | `6e0e3b4` | Interactive 2D Network Mode (HiDPI Canvas2D + `d3-force` + `d3-zoom` + `d3-quadtree`, offscreen glow sprites, cluster gravity, drag/pan/zoom, double-click neighborhood focus, search/filters, low-quality mode). |
| **Phase 2E** | `9274944` | Immersive 3D Galaxy Mode (Three.js + R3F v9 + Drei v10, deterministic 3D constellations, `InstancedMesh` nodes & arrows, batched `LineSegments`, smooth camera fly-to, cluster focus preserving bridges, WebGL fallback). |
| **Phase 2F** | `7dab3d0` | Unified slide-over Evidence Explorer (`Inspector`, `Source Text` exact `startChar`/`endChar` highlighter with auto-scroll, and real backend `POST /api/path` shortest-path explorer synchronized across 2D & 3D). |
| **Phase 2G** | `ad8245b` | Performance code-splitting (`React.lazy` + Vite `manualChunks`, **−72.4%** initial JS), `ErrorBoundary`, responsive viewport refinement (`100dvh`, mobile-collapsed filters), and production preview verification. |

---

## 3. Architecture Overview

```text
SYNAPTIX-CODERED26/
├── backend/                     # FastAPI + spaCy (en_core_web_sm) + NetworkX + pypdf
│   ├── app/
│   │   ├── data/samples.py      # computing_pioneers & clean_energy_grid datasets
│   │   ├── graph/analytics.py   # NetworkX centrality, modularity communities & /api/path
│   │   ├── nlp/
│   │   │   ├── extractor.py     # spaCy NER, canonical dedup, SVO/prep/co-occurrence
│   │   │   └── pdf_parser.py    # In-memory pypdf extraction & error handling
│   │   ├── main.py              # FastAPI app, CORS, 6 REST endpoints
│   │   └── schemas.py           # Canonical Pydantic v2 KnowledgeGraph contract
│   ├── tests/
│   │   └── test_api_and_pipeline.py
│   └── requirements.txt
├── frontend/                    # React 19 + Vite 6 + TypeScript 5.7
│   ├── src/
│   │   ├── components/
│   │   │   ├── choreography/    # 6-stage post-response synthesis (lazy)
│   │   │   ├── common/          # ErrorBoundary
│   │   │   ├── evidence/        # Slide-over EvidenceExplorer + SourceTextHighlighter
│   │   │   ├── galaxy/          # 3D GalaxyMode + GalaxyScene + galaxyLayout (lazy)
│   │   │   ├── landing/         # LandingExperience + IngestionWorkspace
│   │   │   ├── network/         # 2D NetworkMode + NetworkCanvas + networkEngine (lazy)
│   │   │   └── workspace/       # WorkspaceShell (shared header + viewport + drawer)
│   │   ├── data/sampleGraph.ts  # Offline fallback KnowledgeGraph (19 nodes, 32 edges, 4 clusters)
│   │   ├── services/api.ts      # Typed REST + multipart PDF client
│   │   ├── store/useGraphStore.ts # Single canonical Zustand store (synced across 2D & 3D)
│   │   ├── styles/              # tokens.css & global.css
│   │   ├── theme/graphPalette.ts # Unified EntityType & Cluster colors
│   │   ├── types/graph.ts       # Canonical TypeScript contract (mirrors schemas.py)
│   │   └── utils/graphSelectors.ts # Non-mutating filtered graph selectors
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.ts           # /api proxy (:5173 & :4173 -> :8000) & manualChunks
└── synaptix-v2/                 # Original standalone HTML prototype (DO NOT MODIFY/DELETE)
```

### Canonical Contract (`KnowledgeGraph`, `schemaVersion: "1.0.0"`)
Mirrored 1-to-1 between `backend/app/schemas.py` and `frontend/src/types/graph.ts`:
- `sources[]`: Indexed documents and `sentences[]` with exact `startChar`/`endChar` offsets.
- `nodes[]`: Deduplicated canonical entities with `aliases[]`, `type`, `salience`, `mentionCount`, `clusterId`, NetworkX `metrics` (`degree`, `weightedDegree`, `betweenness`, `pageRank`), and `mentions[]`.
- `edges[]`: Candidate relationships with `category` (`"direct"` vs `"cooccurrence"`), `extractionMethod`, `directed`, `weight`, `confidence`, `verified: false`, and `evidence[]` (`sourceId`, `sentenceId`, `quote`, character offsets).
- `clusters[]`, `analytics`, and `pipelineStages[]`.

---

## 4. API Endpoints

| Method & Path | Purpose |
| :--- | :--- |
| `GET /api/health` | Reports backend status, `spacyModel`, `spacyLoaded`, and `networkxVersion`. |
| `GET /api/samples` | Lists built-in sample dataset keys, titles, and previews. |
| `GET /api/samples/{sample_key}` | Generates and returns a full `KnowledgeGraph` for `computing_pioneers` or `clean_energy_grid`. |
| `POST /api/ingest` | Accepts `{ title, text, maxEntities, includeCooccurrence }` (`1–50,000` chars) and returns `KnowledgeGraph`. |
| `POST /api/ingest/pdf` | Accepts multipart `.pdf` (`UploadFile`), extracts text via `pypdf`, and runs the canonical ingestion pipeline. |
| `POST /api/path` | Accepts `{ graph, sourceNodeId, targetNodeId }` and returns `PathResponse` (`found`, `nodeIds`, `edgeIds`, `hops`, `totalConfidence`). |

---

## 5. Verified Testing & Build Evidence (Observed on Windows 11)

Verified in Conda environment `synaptix` (`Python 3.11.18`) and Node `v24.21.0` / npm `11.19.0`:

1. **Backend Test Suite (`pytest -v` in `backend/`):** **19 passed** (8 core API/NLP/analytics/PDF tests + 11 security regression tests covering PDF size/page/text bounds, chunked/missing-`Content-Length` & multipart ASGI body limits, bounded concurrent body buffering admission/429/recovery, `/api/path` bounds, cancellation-safe NLP concurrency `429`, dense-sentence `O(1)` co-occurrence, sanitized errors, and security headers/CORS).
2. **Frontend Typecheck (`npm run typecheck`):** Passed with `0` errors.
3. **Frontend Production Build (`npm run build`):**
   - Initial Landing JS reduced from `1,516.62 kB` (gzip `429.78 kB`) to **`418.54 kB`** (gzip **`128.59 kB`**) — **−72.4% raw / −70.1% gzip**.
   - `GalaxyMode` (`973.11 kB` / gzip `262.73 kB`) and `NetworkMode` + `vendor-d3` (`84.07 kB` / gzip `29.54 kB`) are strictly lazy-loaded on demand; verified absent from `dist/index.html`.
4. **Live Production Preview Smoke Test (`http://127.0.0.1:4173` → `:8000`):** Verified `/api/health`, both sample corpora, pasted text, `.txt`, `.md`, valid `.pdf`, corrupt `.pdf` (`400`), and `/api/path` (multi-hop found + missing node handled).
5. **Frontend Dependency Audit (`npm audit --omit=dev`):** `0` vulnerabilities.

*(Note: Automated Chrome DevTools screenshot capture was not run because Chrome remote debugging was not enabled on the development host; Python `pip-audit`/`bandit` were not installed locally.)*

---

## 6. Installation & Launch Instructions (Windows PowerShell)

### Backend (Conda `synaptix` or `.venv`)
```powershell
# Conda setup
conda create -n synaptix python=3.11 -y
conda activate synaptix
pip install -r backend\requirements.txt
python -m spacy download en_core_web_sm

# Verify tests
Set-Location backend
pytest -v

# Start backend (development)
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000

# Start backend (production / demo — omit --reload)
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### Frontend (`frontend/`)
```powershell
Set-Location frontend
npm ci

# Development server (http://127.0.0.1:5173, proxies /api -> :8000)
npm run dev

# Production build & preview (http://127.0.0.1:4173, proxies /api -> :8000)
npm run typecheck
npm run build
npm run preview
```

---

## 7. Known Limitations & Remaining Pre-Production Work

### Current Limitations
- Deterministic local NLP (`spaCy en_core_web_sm`); no LLM or external knowledge verification (`verified: false` on all edges).
- Text-based `.pdf` only (`pypdf`); no OCR for scanned PDFs and `.docx` is deferred.
- Stateless backend with no database, authentication, or server-side persistence.
- Offline fallback covers `computing_pioneers` display only; live ingestion and `/api/path` require the backend.

### Remaining Work Before Public Deployment
Application-level ASGI per-request body limits, per-backend-process bounded concurrent POST body buffering (`SYNAPTIX_MAX_CONCURRENT_BODY_BUFFERS`, default `4`, not shared across multiple Uvicorn worker processes), PDF page/character caps, cancellation-safe NLP concurrency bounds, `O(1)` co-occurrence lookup, sanitized errors, env-driven CORS, and API security headers are implemented. Before public internet exposure, the following infrastructure-level requirements remain:
1. **Reverse-Proxy Edge Controls:** Deploy behind Nginx/Cloudflare/API Gateway with per-IP rate limiting and edge request-body limits (`client_max_body_size 16m`) so abusive traffic is dropped before reaching Python workers.
2. **TLS Termination & Frontend Hosting Headers:** Terminate HTTPS/TLS at the edge (`SYNAPTIX_ENABLE_HSTS=true`, `SYNAPTIX_ENV=production`, `SYNAPTIX_CORS_ORIGINS=<prod-origin>`) and serve `frontend/dist/` with a compatible frontend `Content-Security-Policy` and `X-Frame-Options: DENY`.
3. **Python Dependency Auditing (CI):** Run `pip-audit` (and optionally `bandit`) against `backend/requirements.txt` in CI (not installed locally; Python CVEs remain unverified).
4. **PDF Parser Subprocess Isolation (Optional):** Application-level limits do not completely eliminate pathological `pypdf` decompression-bomb risk; isolate PDF parsing in a memory/time-bounded worker subprocess if accepting untrusted public uploads.

---

## 8. Non-Negotiable Architecture Rules for Future Contributors

1. **One Canonical Graph:** Galaxy Mode and Network Mode must continue sharing the exact same `KnowledgeGraph` in `useGraphStore` without mutating it.
2. **Data-Driven Visualization:** Never render decorative fake entities or relationships in 2D or 3D.
3. **Epistemic Transparency:** Always surface verbatim source quotes, distinguish `direct` from `cooccurrence`, and preserve `verified: false`.
4. **Preserve Offline Fallback & `synaptix-v2/`:** Keep `frontend/src/data/sampleGraph.ts` working and leave `synaptix-v2/` untouched.
5. **No Secrets or Fabricated Claims:** Never commit `.env`, `.venv/`, `node_modules/`, or API keys.
