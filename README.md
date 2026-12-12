# SYNAPTIX

**Evidence-Backed Knowledge Graph Generation & Dual-Mode Universe Exploration Platform**

![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-3776AB?logo=python&logoColor=white)
![FastAPI 0.115](https://img.shields.io/badge/FastAPI-0.115.6-009688?logo=fastapi&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=050811)
![TypeScript 5.7](https://img.shields.io/badge/TypeScript-5.7-3178C6?logo=typescript&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-R3F%20v9-000000?logo=threedotjs&logoColor=white)
![D3.js](https://img.shields.io/badge/D3.js-Canvas2D-F9A03C?logo=d3dotjs&logoColor=white)
![CODERED '26](https://img.shields.io/badge/CODERED-'26-38BDF8)

---

## 1. Project Overview

**SYNAPTIX** transforms unstructured text and documents into a canonical, evidence-backed knowledge graph that users can inspect through two synchronized visual environments—an **Immersive 3D Galaxy Mode** and a **Precise 2D Network Mode**—paired with a truthful 6-stage **Text-to-Universe** choreography and a source-traceable **Evidence Explorer**.

Every entity, relationship, community cluster, and shortest path in SYNAPTIX is derived deterministically from the submitted text using local NLP (`spaCy en_core_web_sm`) and graph analysis (`NetworkX`), with exact character offsets and verbatim source quotes preserved end to end.

---

## 2. Problem Statement

Analysts, researchers, and students routinely work with dense unstructured documents—reports, historical accounts, technical briefings, and research notes—where key entities and cross-document relationships are buried in linear prose. Existing tools typically suffer from one of two weaknesses:

1. **Opaque "black-box" AI graphs** that hallucinate entities or present inferred links as confirmed facts without verifiable source citations.
2. **Static, single-view visualizations** that either sacrifice spatial clarity on dense networks or fail to connect visual exploration back to the exact sentence that produced a link.

---

## 3. Solution & Key Differentiators

SYNAPTIX addresses both problems with four core design principles:

- **One Canonical `KnowledgeGraph` Contract (`schemaVersion: "1.0.0"`):** Backend Pydantic v2 models and frontend TypeScript interfaces share a strict 1-to-1 schema. Galaxy Mode (3D), Network Mode (2D), Transformation Choreography, and Evidence Explorer all read from a single Zustand store without duplicating or mutating graph data.
- **Epistemic Transparency by Design:** Every extracted relationship explicitly distinguishes **direct syntactic predicates** (`dependency_svo`, `prepositional_pattern`) from lower-confidence **sentence co-occurrence** (`sentence_cooccurrence`), attaches verbatim sentence quotes with exact `startChar`/`endChar` offsets, and marks `verified: false`.
- **Deterministic Local NLP:** No generative LLM or external knowledge base is used. Results are reproducible, explainable, and inspectable without external API keys.
- **Data-Driven Visual Craft:** Every node and edge in 3D Galaxy Mode and 2D Network Mode corresponds 1-to-1 to an actual extracted entity or relationship—never decorative fake graph elements.

---

## 4. Core Features

- **Multi-Format Document Ingestion:** Paste raw text, upload `.txt` or `.md` files, upload text-based `.pdf` documents (via `pypdf`), or load curated built-in sample corpora (`computing_pioneers`, `clean_energy_grid`).
- **6-Stage Text-to-Universe Choreography:** Post-response visual synthesis mapping directly to actual returned graph data, with full Skip (`Esc`), Pause/Resume, step navigation, Replay, and reduced-motion support.
- **Interactive 2D Network Mode:** HiDPI Canvas2D rendering powered by `d3-force`, `d3-zoom`, and `d3-quadtree` with cluster-aware layout, node dragging, double-click neighborhood focus, search, and filters.
- **Immersive 3D Galaxy Mode:** Three.js + React Three Fiber v9 + Drei v10 spatial constellation universe using `InstancedMesh` nodes, batched `LineSegments` edges, smooth camera fly-to, cluster exploration, and graceful WebGL fallback.
- **Slide-Over Evidence Explorer:** Inspect entity centrality metrics, aliases, incoming/outgoing links, verbatim evidence quotes, exact character-offset source highlighting with auto-scroll, and backend `/api/path` shortest-path tracing synchronized across 2D and 3D.
- **Offline Fallback & Performance Controls:** Bundled offline fallback sample graph (`OFFLINE_SAMPLE_GRAPH`), code-split lazy loading (`GalaxyMode` loads only when activated), `Low Quality` performance mode, and `prefers-reduced-motion` support.

---

## 5. Product Workflow

1. **Ingest:** Submit pasted text, upload a `.txt`/`.md`/`.pdf` document, or choose a curated sample dataset on the landing console.
2. **Extract & Analyze (Backend):** FastAPI runs deterministic `spaCy` entity/relation extraction and `NetworkX` centrality/modularity analytics, returning a canonical `KnowledgeGraph`.
3. **Synthesize (Choreography):** Watch the 6-stage post-response transformation turn the source document into entities, relationships, clusters, and a spatial constellation—or skip immediately to the workspace.
4. **Explore (2D & 3D):** Navigate the graph in **Network 2D** or **Galaxy 3D**, filtering by entity type, confidence, co-occurrence, search query, or cluster while preserving full state across mode switches.
5. **Verify (Evidence Explorer):** Click any entity or edge to trace it directly back to the highlighted sentence in the original source text, or compute confidence-weighted shortest paths via `/api/path`.

---

## 6. Galaxy Mode (3D Knowledge Universe)

Galaxy Mode renders the canonical `KnowledgeGraph` as a navigable 3D constellation universe (`Three.js` + `@react-three/fiber` v9 + `@react-three/drei` v10):

- **Deterministic 3D Constellations:** Modularity clusters are positioned along a balanced 3D orbital shell with vertical relief; member entities follow a deterministic Fibonacci spherical spiral around each cluster's highest-PageRank hub.
- **GPU-Efficient Batching:** All actual graph entities render in a single `InstancedMesh` draw call; direct and co-occurrence relationships render via batched `LineSegments` with per-vertex colors and batched directional cones (`InstancedMesh`)—zero per-edge React components.
- **Smooth Camera Choreography:** Orbit, zoom, and pan with `OrbitControls`; clicking a node or cluster smoothly flies the camera to frame it while yielding immediately to manual camera input.
- **Cluster Exploration with Bridges Preserved:** Focusing a cluster highlights its members and preserves inter-cluster bridge connections; **Full Universe** returns smoothly to the complete graph.
- **Distinct Atmosphere & Fallback:** A distant, non-interactive background starfield (radius `82–150`) stays visually separate from actual graph entities and disables in Low Quality mode. WebGL unavailability or context loss triggers a graceful fallback to Network 2D.

---

## 7. Network Mode (Interactive 2D Graph)

Network Mode provides a high-precision 2D scientific graph rendered on a single HiDPI **Canvas2D** viewport:

- **Cluster-Aware Force Layout (`d3-force`):** Radial cluster seeding and gentle cluster-gravity attraction separate communities cleanly alongside link, charge, and collision forces.
- **O(log n) Spatial Hit-Testing (`d3-quadtree`):** Fast hover tooltips, node click selection, edge click inspection, and smooth pointer-captured node dragging.
- **Visual Encoding:** Metric-scaled node radii (PageRank, degree, salience), unified entity colors (`graphPalette.ts`), offscreen pre-rendered glow sprites (zero per-frame `shadowBlur`), solid directional arrows for `direct` predicates, and dashed undirected lines for `cooccurrence`.
- **Exploration Controls:** Cursor-anchored `d3-zoom` pan/zoom, double-click neighborhood zoom-to-focus, entity/alias search, type/cluster/confidence filters, keyboard shortcuts (`+`/`-`, `F` fit, `R` reset, `Esc` clear), and `Perf: High / Low` toggle.

---

## 8. Text-to-Universe Transformation

Because the backend returns completed `KnowledgeGraph` payloads rather than streaming tokens, SYNAPTIX implements a **truthful post-response 6-stage choreography** derived 100% from the returned graph:

1. **01 · Document Scan:** Displays document title, word/character/sentence counts, indexed sentences, and backend `document_scan` timing.
2. **02 · Entity Discovery:** Highlights exact non-overlapping `mentions[]` character offsets inline in `sources[0].text` alongside extracted canonical entities.
3. **03 · Relationship Formation:** Reveals extracted `edges[]`, separating direct predicates (`→`) from sentence co-occurrence (`↔`) with explicit `Unverified` badges.
4. **04 · Cluster Assembly:** Groups actual member entities into NetworkX modularity community pods.
5. **05 · Universe Construction:** Projects actual nodes, clusters, and relationships into a deterministic spatial constellation.
6. **06 · Reveal:** Presents final graph analytics (`nodeCount`, `edgeCount`, `clusterCount`, `componentCount`, `density`) and transitions into the workspace.

Users can **Skip to Workspace** (`Esc`), **Pause/Resume**, jump to any stage, or **Replay Synthesis** from the workspace top bar. When `reducedMotion` is enabled, automatic playback is bypassed and manual replay runs in non-autoplaying step-through mode.

---

## 9. Evidence Explorer

The slide-over **Evidence Explorer** is mounted once in `WorkspaceShell` so investigation context remains synchronized across **Network 2D** and **Galaxy 3D**:

- **Entity Inspector:** Displays entity name, type, canonical `id`, cluster focus chip, aliases, mention count, expandable centrality metrics (`degree`, `pageRank`, `betweenness`, `salience`), grouped incoming/outgoing/undirected relationships, and supporting source sentences.
- **Relationship Inspector:** Displays source/target entities, relationship predicate, category (`direct` vs `cooccurrence`), `extractionMethod`, `confidence`, explicit `Unverified · NLP Extracted` status, co-occurrence caveat, and all verbatim `evidence[]` quotes.
- **Source Text Reader:** Renders verbatim `sources[0].text` with exact `startChar`–`endChar` boundary highlighting—distinguishing the active supporting sentence (with automatic `scrollIntoView`) from entity mentions, safely handling overlapping or missing offsets.
- **Shortest-Path Explorer (`POST /api/path`):** Computes real backend confidence-weighted shortest paths between any two entities, displays hop-by-hop predicates and quotes, and highlights the active path simultaneously in both 2D and 3D modes.

---

## 10. Technical Architecture

```mermaid
flowchart LR
    subgraph Client["Frontend SPA (React 19 + Vite + TypeScript)"]
        UI["Landing & Ingestion Console\n(Paste / .txt / .md / .pdf / Samples)"]
        Store["Zustand Store\n(Single Canonical KnowledgeGraph)"]
        Choreo["6-Stage Choreography\n(Lazy Chunk)"]
        Net2D["Network Mode 2D\n(Canvas2D + D3, Lazy Chunk)"]
        Gal3D["Galaxy Mode 3D\n(Three.js + R3F v9, Lazy Chunk)"]
        Evid["Evidence Explorer\n(Source Offsets + /api/path)"]
    end

    subgraph Server["Backend API (FastAPI + Python 3.11)"]
        API["REST Endpoints\n/api/ingest, /api/ingest/pdf\n/api/samples, /api/path, /api/health"]
        PDF["pypdf Text Extractor\n(In-Memory BytesIO)"]
        NLP["spaCy en_core_web_sm\nNER + Dedup + SVO / Prep / Co-occur"]
        NX["NetworkX Analytics\nCentrality + Modularity + Shortest Path"]
    end

    UI -->|"JSON / Multipart PDF"| API
    API -->|"PDF bytes"| PDF
    PDF -->|"Extracted text"| NLP
    API -->|"Raw text"| NLP
    NLP -->|"Nodes, Edges, Offsets"| NX
    NX -->|"Canonical KnowledgeGraph v1.0.0"| Store
    Store --> Choreo
    Store --> Net2D
    Store --> Gal3D
    Store --> Evid
    Evid -->|"POST /api/path"| API
```

---

## 11. Technology Stack

| Layer | Technologies & Pinned Versions |
| :--- | :--- |
| **Backend API** | Python `3.11+`, FastAPI `0.115.6`, Uvicorn `0.34.0`, Pydantic `2.10.4` |
| **NLP & Document Parsing** | spaCy `3.8.4` (`en_core_web_sm`), pypdf `7.3.1`, `python-multipart 0.0.34` |
| **Graph Analytics** | NetworkX `3.4.2` (pure-Python weighted PageRank; no SciPy required) |
| **Backend Testing** | pytest `8.3.4`, httpx `0.28.1` |
| **Frontend Core** | React `^19.0.0`, TypeScript `~5.7.2`, Vite `^6.0.5`, Zustand `^5.1.0` |
| **2D Visualization** | Canvas2D + `d3-force`, `d3-zoom`, `d3-quadtree`, `d3-selection` |
| **3D Visualization** | `three ^0.187.0`, `@react-three/fiber ^9.8.2`, `@react-three/drei ^10.7.9` |
| **UI Motion & Icons** | `framer-motion ^12.43.0`, `lucide-react ^1.91.0` |

---

## 12. NLP & Relationship Extraction Methodology

SYNAPTIX uses a **deterministic local NLP pipeline** (`backend/app/nlp/extractor.py`) powered by `spaCy en_core_web_sm`—**not** a generative AI model:

1. **Sentence Segmentation (`document_scan`):** Segments input text into indexed `SentenceRecord` objects with exact `startChar`/`endChar` offsets.
2. **Candidate Entity Detection (`entity_highlight`):** Combines spaCy NER spans (excluding numeric/temporal labels like `CARDINAL`, `DATE`, `PERCENT`), curated technical/concept multi-word keywords, and proper-noun/acronym noun chunks.
3. **Canonical Deduplication (`entity_extract`):** Strips leading articles (`"The Analytical Engine"` → `"Analytical Engine"`) and trailing possessives (`"Ada Lovelace's"` → `"Ada Lovelace"`), folds to `canonicalKey`, preserves surface `aliases[]`, assigns deterministic SHA-1 node IDs (`ent_<slug>_<hash>`), and scores salience.
4. **Evidence-Backed Relationship Extraction (`relation_form`):**
   - **`direct` relationships (`directed: true`):** Extracted via `dependency_svo` (subject–verb–object / prepositional verb trees, confidence `0.80–0.86+`) and `prepositional_pattern` (noun–preposition–noun phrases, confidence `0.68+`).
   - **`cooccurrence` relationships (`directed: false`):** Optional `sentence_cooccurrence` fallback (confidence `0.40+`) when entities appear in the same sentence without a direct syntactic link.
   - **Epistemic Guarantee:** Every edge records verbatim `evidence[]` quotes, `sentenceId`, character offsets, `extractionMethod`, and **`verified: false`**. Relationships are extraction candidates, not independently verified facts.

---

## 13. Graph Analytics

Computed per graph in `backend/app/graph/analytics.py` using NetworkX:

- **Node Centrality:** Degree, weighted degree, normalized betweenness centrality (`nx.betweenness_centrality`), and pure-Python weighted PageRank (avoids a heavy SciPy dependency).
- **Community Detection:** `nx.community.greedy_modularity_communities` weighted by edge support, sorted deterministically and labeled by each community's anchor hub.
- **Graph-Level Summary:** `nodeCount`, `edgeCount`, `directEdgeCount`, `cooccurrenceEdgeCount`, `density`, `componentCount`, `clusterCount`, `topHubs` (top 5), and `typeDistribution`.
- **Shortest-Path Finding (`POST /api/path`):** Computes the lowest-cost (highest-confidence) shortest path via `nx.shortest_path(..., weight="cost")` where `cost = max(0.05, 1.15 - confidence)`, returning `nodeIds`, `edgeIds`, `hops`, and joint `totalConfidence`.

---

## 14. API Endpoint Reference

| Method & Endpoint | Request Body / Params | Response | Purpose |
| :--- | :--- | :--- | :--- |
| `GET /api/health` | — | `HealthResponse` | Service health, spaCy model load status, NetworkX version. |
| `GET /api/samples` | — | `SampleSummary[]` | Lists built-in sample corpora (`computing_pioneers`, `clean_energy_grid`). |
| `GET /api/samples/{sample_key}` | Path param `sample_key` | `KnowledgeGraph` | Runs full extraction + analytics on a built-in sample dataset. |
| `POST /api/ingest` | JSON `{ title, text, maxEntities, includeCooccurrence }` | `KnowledgeGraph` | Extracts canonical graph from plain text (`1–50,000` chars, `5–150` entities). |
| `POST /api/ingest/pdf` | Multipart `file` (`.pdf`), optional `title`, `maxEntities`, `includeCooccurrence` | `KnowledgeGraph` | Extracts text via `pypdf` and passes it into the canonical ingestion pipeline. |
| `POST /api/path` | JSON `{ graph, sourceNodeId, targetNodeId }` | `PathResponse` | Computes highest-confidence shortest path between two entities. |

---

## 15. Repository Structure

```text
SYNAPTIX-CODERED26/
├── backend/
│   ├── app/
│   │   ├── data/samples.py                      # Curated sample intelligence datasets
│   │   ├── graph/analytics.py                   # NetworkX centrality, modularity & pathfinding
│   │   ├── nlp/
│   │   │   ├── extractor.py                     # spaCy NER, deduplication & relation extraction
│   │   │   └── pdf_parser.py                    # pypdf text extraction & error handling
│   │   ├── main.py                              # FastAPI app, CORS & REST endpoints
│   │   └── schemas.py                           # Canonical Pydantic v2 KnowledgeGraph models
│   ├── tests/
│   │   └── test_api_and_pipeline.py             # 19 pytest API, NLP, analytics, PDF & security tests
│   └── requirements.txt                         # Pinned Python dependencies
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── choreography/                    # 6-stage Text-to-Universe choreography
│   │   │   ├── common/ErrorBoundary.tsx         # Renderer error recovery boundary
│   │   │   ├── evidence/                        # Slide-over Evidence Explorer & Source Highlighter
│   │   │   ├── galaxy/                          # Lazy-loaded 3D Galaxy Mode (Three.js + R3F v9)
│   │   │   ├── landing/                         # Cinematic landing page & Ingestion Console
│   │   │   ├── network/                         # Lazy-loaded 2D Network Mode (Canvas2D + D3)
│   │   │   └── workspace/WorkspaceShell.tsx     # Persistent dual-mode HUD & viewport
│   │   ├── data/sampleGraph.ts                  # Bundled offline fallback KnowledgeGraph
│   │   ├── services/api.ts                      # Typed REST & multipart PDF client
│   │   ├── store/useGraphStore.ts               # Shared Zustand canonical graph store
│   │   ├── styles/                              # Design system tokens & global styles
│   │   ├── theme/graphPalette.ts                # Unified 2D/3D/UI entity & cluster palette
│   │   ├── types/graph.ts                       # Canonical TypeScript KnowledgeGraph contract
│   │   └── utils/graphSelectors.ts              # Non-mutating filtered graph selectors
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.ts                           # /api proxy (:5173 & :4173 -> :8000) & chunking
├── synaptix-v2/                                 # Original standalone HTML prototype (preserved)
├── HANDOVER.md                                  # Developer & AI handover reference
└── README.md
```

---

## 16. Installation Instructions (Windows PowerShell)

### Prerequisites
- **Python 3.11+** (Conda or standard `venv`)
- **Node.js 20+** and **npm 10+**
- **Git**

### Backend Setup

Choose **either** Conda (recommended on Windows) or a standard Python virtual environment from the repository root:

```powershell
# Option A: Conda environment
conda create -n synaptix python=3.11 -y
conda activate synaptix
pip install -r backend\requirements.txt
python -m spacy download en_core_web_sm
```

```powershell
# Option B: Standard Python venv
python -m venv backend\.venv
.\backend\.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
python -m spacy download en_core_web_sm
```

### Frontend Setup

From `frontend\`:

```powershell
Set-Location frontend
npm ci
```

---

## 17. Local Development Instructions

Run the backend and frontend in **two separate PowerShell terminals**.

### Terminal 1 — FastAPI Backend (Development with Auto-Reload)

```powershell
Set-Location backend
conda activate synaptix
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

> **Note:** `--reload` is for local development only; omit `--reload` for production or stable demo runs.

### Terminal 2 — Vite Dev Server (`http://127.0.0.1:5173`)

```powershell
Set-Location frontend
npm run dev
```

Vite automatically proxies `/api/*` requests from `http://127.0.0.1:5173` to `http://127.0.0.1:8000`.

---

## 18. Production Build & Preview Instructions

### 1. Build the Optimized Frontend Bundle

From `frontend\`:

```powershell
Set-Location frontend
npm run typecheck
npm run build
```

Production build optimization splits `GalaxyMode` (Three.js + R3F + Drei) and `NetworkMode` (D3) into lazy-loaded chunks so Three.js is never downloaded until Galaxy 3D is activated.

### 2. Start Backend (Without `--reload`)

From `backend\`:

```powershell
Set-Location backend
conda activate synaptix
uvicorn app.main:app --host 127.0.0.1 --port 8000
```

### 3. Preview the Production Frontend Locally (`http://127.0.0.1:4173`)

From `frontend\`:

```powershell
Set-Location frontend
npm run preview
```

`vite.config.ts` proxies `/api/*` on port `4173` to `http://127.0.0.1:8000` for local production-build verification. For public production hosting, serve `frontend/dist/` via a dedicated static web server or CDN behind TLS.

---

## 19. Test Instructions

### Backend Test Suite (`pytest`)

```powershell
Set-Location backend
conda activate synaptix
pytest -v
```

Covers health checks, entity extraction and exact character offsets, alias deduplication, direct vs. co-occurrence evidence separation, NetworkX analytics and `/api/path`, input validation, PDF ingestion (success, error cases, size/page/text limits), ASGI chunked/multipart body limits and concurrent buffering bounds, cancellation-safe NLP concurrency limits, sanitized errors, and security headers/CORS (**19 tests**).

### Frontend Typecheck & Build Verification

```powershell
Set-Location frontend
npm run typecheck
npm run build
```

---

## 20. Supported File Formats

| Input Method | Format | Extraction Path | Limits & Notes |
| :--- | :--- | :--- | :--- |
| Paste Text | Plain text | `POST /api/ingest` | `1–50,000` characters |
| File Upload | `.txt`, `.md` | Client UTF-8 read → `POST /api/ingest` | `1–50,000` characters |
| File Upload | `.pdf` | Multipart upload → `POST /api/ingest/pdf` (`pypdf`) | Up to `15 MB`; text-based PDFs only (no OCR; encrypted/blank PDFs rejected cleanly) |
| Sample Corpus | Built-in | `GET /api/samples/{sample_key}` | `computing_pioneers`, `clean_energy_grid` (+ offline fallback) |

*`.docx` upload is intentionally deferred.*

---

## 21. Current Limitations

- **Deterministic Local NLP:** Uses `spaCy en_core_web_sm` and rule-based dependency patterns rather than an LLM; complex coreference resolution or implicit multi-sentence semantics are not inferred.
- **Unverified Candidate Relationships:** All extracted links carry `verified: false` and must be reviewed using the Evidence Explorer before being treated as facts.
- **Text-Based PDFs Only:** `pypdf` extracts embedded text layers; scanned image-only PDFs (OCR) and password-protected PDFs are not supported.
- **Stateless Architecture:** Graphs exist in request/browser memory only—there is no server-side database, user authentication, or saved workspace persistence.
- **Limited Offline Fallback:** If the backend is offline, the bundled `computing_pioneers` sample graph loads in the browser, but live text/PDF ingestion and `/api/path` require the FastAPI backend.

---

## 22. Security & Privacy Considerations

SYNAPTIX is designed for **local-first, stateless processing**: documents are parsed in memory (never written to server disk), no secrets or API keys are required, and the React frontend renders all text via auto-escaped JSX without `dangerouslySetInnerHTML`, `localStorage`, or third-party trackers.

### Application-Level Backend Safeguards
- **Pure-ASGI Streaming Body & Concurrency Limits:** Enforces per-request body limits before Starlette multipart parsing or Pydantic validation—even on chunked requests without `Content-Length` (`256 KB` on `/api/ingest`, `4 MB` on `/api/path`, `15 MB + 256 KB` multipart headroom on `/api/ingest/pdf`)—and bounds concurrent in-memory POST body buffers **per backend process** (`SYNAPTIX_MAX_CONCURRENT_BODY_BUFFERS`, default `4`, returning `429` + `Retry-After` on excess; not shared across multiple Uvicorn worker processes), attaching security headers to early `413` and `429` responses.
- **Bounded PDF Extraction:** `POST /api/ingest/pdf` also streams `UploadFile` in `64 KB` chunks (`15 MB` file limit), enforces a `100`-page maximum (`413`), and caps per-page extraction as soon as `50,000` characters are reached.
- **Bounded `/api/path` Payloads:** Enforces `250` max nodes, `2,500` max edges, `20` max sources, and `250` max clusters, with pathfinding offloaded off the asyncio event loop.
- **Cancellation-Safe NLP Concurrency & Sample Caching:** Bounds active + queued NLP worker-thread jobs (`429 Too Many Requests` with `Retry-After` when saturated) without releasing thread capacity prematurely if a client disconnects mid-request; caches built-in sample graphs via deep-copied immutable responses; uses `O(1)` direct-pair lookup with a `25`-entity per-sentence co-occurrence cap.
- **Security Headers & Sanitized Errors:** Sets `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, strict API `Content-Security-Policy`, and opt-in HTTPS-only `Strict-Transport-Security`; logs full exceptions server-side while returning sanitized client error messages.

### Production Environment Variables

| Variable | Default (Dev) | Production Recommendation |
| :--- | :--- | :--- |
| `SYNAPTIX_ENV` | `development` | `production` (disables `/docs`, `/redoc`, `/openapi.json` by default; redacts health versions) |
| `SYNAPTIX_CORS_ORIGINS` | `localhost:5173,4173` | Comma-separated production frontend origin(s), e.g. `https://synaptix.example.com` |
| `SYNAPTIX_ENABLE_DOCS` | `true` (dev) / `false` (prod) | `false` |
| `SYNAPTIX_ENABLE_HSTS` | `false` | `true` (emitted only when request is HTTPS / `X-Forwarded-Proto: https`) |
| `SYNAPTIX_MAX_CONCURRENT_NLP` | `4` | Tune to available CPU cores |
| `SYNAPTIX_MAX_QUEUED_NLP` | `4` | Keep small to bound tail latency |
| `SYNAPTIX_MAX_CONCURRENT_BODY_BUFFERS` | `4` | Bounds simultaneous in-memory POST body buffers **per backend process** across `/api/ingest`, `/api/ingest/pdf`, and `/api/path` (not shared across multiple worker processes) |

### Reverse-Proxy & Remaining Production Requirements
Application-level ASGI limits do **not** replace network-edge protection and do **not** provide complete protection against malicious PDF compression bombs or unrestricted public DoS. Before public internet exposure, deploy behind a reverse proxy/CDN with:
- Edge per-IP rate limiting and request-body size limits (e.g., Nginx `client_max_body_size 16m`, `limit_req`) to drop abusive traffic before Python workers handle it.
- HTTPS/TLS termination and frontend static hosting security headers (`Content-Security-Policy` compatible with Vite, Canvas2D, WebGL, and fonts; `X-Frame-Options: DENY`; `HSTS`).
- Automated Python dependency auditing (`pip-audit`) in CI alongside `npm audit --omit=dev`.
- Optional worker-subprocess isolation with hard memory/CPU limits if untrusted public PDFs will be accepted.

---

## 23. Future Improvements

- **Edge & Deployment Hardening:** Reverse-proxy rate limiting, TLS termination, frontend CDN CSP headers, CI `pip-audit` checks, and optional subprocess isolation for untrusted PDF parsing.
- **Extraction & Format Extensions:** Optional `.docx` parsing, OCR pipeline for scanned PDFs, and coreference resolution.
- **Persistence & Collaboration:** Optional database storage, graph export/import, and user authentication.
- **Automated Frontend Testing:** Vitest + Testing Library unit/integration suites and Playwright E2E regression tests.

---

## 24. CODERED '26 Project Context

SYNAPTIX was developed for **CODERED '26** as a modular evolution of the original standalone HTML prototype preserved untouched in [`synaptix-v2/`](./synaptix-v2/). All Phase 1 (backend NLP/graph foundation) and Phase 2 (2A–2G: design system, PDF ingestion, landing experience, 6-stage choreography, 2D Network Mode, 3D Galaxy Mode, Evidence Explorer, shortest-path tracing, code-splitting, and responsive polish) milestones have been completed and checkpointed on `main`.
