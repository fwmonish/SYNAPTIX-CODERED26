# SYNAPTIX — Developer & AI Handover Guide (Phase 1)

## 1. Project Purpose & Product Vision

**SYNAPTIX** is an interactive knowledge graph generation and visualization platform that transforms unstructured text into a meaningful, explorable network of entities, relationships, and verifiable source evidence.

### Intended Product Experience
- **Cinematic landing experience** with a dark atmospheric identity (`#070a12` / `#0c1220`), electric blue/cyan/violet accents, and refined typography.
- **Document and text ingestion** with an **animated, skippable 6-stage text-to-knowledge transformation** (document scanning → entity highlighting → entity extraction → relationship formation → cluster assembly → final graph reveal).
- **Immersive Galaxy Mode** (3D interactive constellation view via Three.js / React Three Fiber).
- **Precise Network Mode** (2D cluster-aware force graph via D3.js + Canvas2D).
- **Interactive entity exploration**, **animated relationship paths**, **evidence-backed relationships**, and **graph analytics**.

> **Original Prototype Preserved:** The original standalone HTML prototype from CODERED '26 is preserved untouched in [`synaptix-v2/`](./synaptix-v2/).

---

## 2. Current Architecture (Phase 1)

The repository has been migrated from the standalone prototype into a modular, strictly typed full-stack foundation:

```text
SYNAPTIX/
├── backend/                     # FastAPI + spaCy (en_core_web_sm) + NetworkX
│   ├── app/
│   │   ├── data/samples.py      # Built-in sample intelligence datasets
│   │   ├── graph/analytics.py   # NetworkX centrality, modularity clusters, pathfinding
│   │   ├── nlp/extractor.py     # spaCy NER, dedup, SVO/prep/co-occurrence extraction
│   │   ├── main.py              # FastAPI app, CORS, REST endpoints
│   │   └── schemas.py           # Canonical Pydantic v2 schemas
│   ├── tests/
│   │   └── test_api_and_pipeline.py
│   └── requirements.txt
├── frontend/                    # React + Vite + TypeScript foundation
│   ├── src/
│   │   ├── data/sampleGraph.ts  # Validated offline fallback KnowledgeGraph
│   │   ├── services/api.ts      # Typed REST client
│   │   ├── types/graph.ts       # Canonical TypeScript contract (mirrors schemas.py)
│   │   ├── App.tsx              # Phase 1 verification placeholder shell
│   │   ├── main.tsx
│   │   └── vite-env.d.ts
│   ├── index.html
│   ├── package.json
│   ├── package-lock.json
│   ├── tsconfig*.json
│   └── vite.config.ts           # Proxies /api -> http://127.0.0.1:8000
├── synaptix-v2/                 # Original standalone HTML prototype (DO NOT MODIFY/DELETE)
├── .gitignore
├── README.md
└── HANDOVER.md
```

### Canonical Contract (`KnowledgeGraph`)
Both backend (`backend/app/schemas.py`) and frontend (`frontend/src/types/graph.ts`) share a single canonical `KnowledgeGraph` structure (`schemaVersion: "1.0.0"`):
- `sources[]`: Indexed documents and `sentences[]` with exact `startChar` / `endChar` offsets.
- `nodes[]`: Deduplicated canonical entities with `aliases[]`, `type`, `salience`, `mentionCount`, `clusterId`, NetworkX `metrics` (`degree`, `weightedDegree`, `betweenness`, `pageRank`), and `mentions[]`.
- `edges[]`: Relationships with `category` (`"direct"` vs `"cooccurrence"`), `extractionMethod` (`"dependency_svo"` | `"prepositional_pattern"` | `"sentence_cooccurrence"`), `directed`, `weight`, `confidence`, `verified: false`, and `evidence[]` (`sourceId`, `sentenceId`, `quote`, character offsets).
- `clusters[]` & `analytics`: Modularity communities, `density`, `componentCount`, `clusterCount`, `topHubs`, and `typeDistribution`.
- `pipelineStages[]`: Actual stage timings and item counts (`document_scan`, `entity_highlight`, `entity_extract`, `relation_form`, `cluster_assemble`).

---

## 3. Completed Phase 1 Features

1. **Project Structure & Dual Schema Contract**: Created `backend/` and `frontend/` with 1-to-1 matching Pydantic and TypeScript schemas.
2. **FastAPI Service & Health Check**: Implemented FastAPI app with CORS for Vite (`localhost:5173` / `4173`) and `/api/health`.
3. **spaCy `en_core_web_sm` NLP Pipeline**:
   - Linguistic sentence segmentation with verified character offsets.
   - Multi-source entity detection (spaCy NER + domain tech/concept terms + noun-chunk proper nouns/acronyms).
   - Canonical deduplication (normalizes leading articles such as `"The Analytical Engine"` / `"Analytical Engine"` and trailing possessives `"Ada Lovelace's"` while retaining `aliases[]`).
4. **Evidence-Backed Relationship Extraction**:
   - `dependency_svo` and `prepositional_pattern` edges labeled as `category: "direct"` (`directed: true`, higher confidence `0.68–0.86`).
   - `sentence_cooccurrence` edges labeled as `category: "cooccurrence"` (`directed: false`, lower confidence `0.40+`).
   - Every edge preserves exact `quote` and `sentenceId` evidence and explicitly marks `verified: false`.
5. **NetworkX Graph Analytics & Pathfinding**:
   - Computes degree, weighted degree, normalized betweenness centrality, pure-Python weighted PageRank (avoids a `scipy` dependency), `greedy_modularity_communities` clusters, connected components, density, and top hubs.
   - Confidence-weighted shortest-path computation (`POST /api/path`).
6. **Sample Datasets & Offline Fallback**:
   - `computing_pioneers` and `clean_energy_grid` in `backend/app/data/samples.py`.
   - Validated `computing_pioneers` payload bundled in `frontend/src/data/sampleGraph.ts` (`engine.mode = "offline_fallback"`) with 19 nodes, 32 edges (18 direct, 14 co-occurrence), and 4 clusters.
7. **Automated Tests**: 6 unit/integration tests in `backend/tests/test_api_and_pipeline.py`.

---

## 4. Actual Verification Results (Observed Before Handover)

All checks below were executed on Windows 11 (Python `3.11.9`, Node `v24.21.0`, npm `11.19.0`):

1. **Backend Test Suite** (`backend\.venv\Scripts\python.exe -m pytest -v` in `backend/`):
   - **6 passed in 2.23s**:
     - `test_health_endpoint` — PASSED
     - `test_entity_extraction_and_sentence_offsets` — PASSED
     - `test_duplicate_and_alias_deduplication` — PASSED
     - `test_relationship_evidence_and_cooccurrence_distinction` — PASSED
     - `test_networkx_analytics_and_pathfinding` — PASSED
     - `test_ingest_validation_and_missing_path_node` — PASSED
2. **Live FastAPI Health Smoke Test** (`uvicorn app.main:app --host 127.0.0.1 --port 8019`):
   - `GET /api/health` returned:
     `{"status":"ok","service":"synaptix-backend","spacyModel":"en_core_web_sm","spacyLoaded":true,"networkxVersion":"3.4.2"}`
3. **Frontend Typecheck & Production Build** (in `frontend/`):
   - `npm run typecheck` (`tsc -b --noEmit`): passed with 0 errors.
   - `npm run build` (`tsc -b && vite build`): succeeded in 568ms (`dist/index.html` 0.48 kB, `dist/assets/index-DHE7NRhT.js` 254.34 kB).

---

## 5. Exact Windows Setup & Run Commands

### Prerequisites on the New Windows Machine
- Python 3.11+ (`python --version`)
- Node.js 20+ / npm (`node --version`, `npm --version`)
- Git (`git --version`)

### Backend Setup & Run (Windows PowerShell)

From the repository root (`SYNAPTIX\`):

```powershell
# 1. Create a fresh virtual environment
python -m venv backend\.venv

# 2. Install pinned Python dependencies
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt

# 3. Download the spaCy English model
backend\.venv\Scripts\python.exe -m spacy download en_core_web_sm

# 4. Run the test suite to verify installation
Set-Location backend
.\.venv\Scripts\python.exe -m pytest -v

# 5. Start the FastAPI server (http://127.0.0.1:8000)
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

### Frontend Setup & Run (Windows PowerShell)

In a second terminal from `SYNAPTIX\frontend\`:

```powershell
# 1. Install npm dependencies
npm install

# 2. Typecheck
npm run typecheck

# 3. Start Vite dev server (http://localhost:5173, proxies /api to :8000)
npm run dev

# 4. Optional production build verification
npm run build
```

---

## 6. API Endpoints

| Method & Path | Purpose |
| :--- | :--- |
| `GET /api/health` | Reports backend status, `spacyModel`, `spacyLoaded`, and `networkxVersion`. |
| `GET /api/samples` | Lists available built-in sample dataset keys, titles, and previews. |
| `GET /api/samples/{sample_key}` | Generates and returns a full `KnowledgeGraph` for `computing_pioneers` or `clean_energy_grid`. |
| `POST /api/ingest` | Accepts `{ title, text, maxEntities, includeCooccurrence }` and returns a complete `KnowledgeGraph`. |
| `POST /api/path` | Accepts `{ graph, sourceNodeId, targetNodeId }` and returns `PathResponse` (`found`, `nodeIds`, `edgeIds`, `hops`, `totalConfidence`). |

---

## 7. Current Limitations

- **Frontend UI is a Phase 1 placeholder only** (`frontend/src/App.tsx`); the cinematic landing page, ingestion workspace, transformation choreography, Network Mode, Galaxy Mode, and analytics panels are not yet implemented.
- **Plain-text ingestion only**: File parsing for `.pdf`, `.docx`, or uploaded files is not implemented yet.
- **Deterministic local NLP**: Extraction uses `spaCy en_core_web_sm` + dependency/lexical rules; it does not use an LLM or external knowledge base, and all extracted relationships carry `verified: false`.
- **No database or authentication**: Graphs exist per request / in memory and are not persisted server-side.
- **No deployment configuration** has been added yet for the split `frontend/` + `backend/` services (`synaptix-v2/vercel.json` belongs only to the original static prototype).

---

## 8. Phase 2 Instructions & Approved Technology Stack

### Approved Technology Decisions
1. **Frontend**: React + Vite + TypeScript
2. **Immersive Visualization (Phase 4)**: Three.js + React Three Fiber
3. **Network Visualization (Phase 3)**: D3.js with Canvas2D (`d3-force`, `d3-zoom`, `d3-quadtree`)
4. **UI Animation (Phase 2+)**: Framer Motion
5. **Backend**: Python + FastAPI
6. **NLP**: spaCy `en_core_web_sm`
7. **Graph Analysis**: NetworkX
8. **State Management**: Zustand, if justified by multi-panel/dual-mode state synchronization

### Recommended Roadmap From Here
- **Phase 2 (Next)**: Design system tokens, **Cinematic Landing Experience**, **Document & Text Ingestion UI** (paste + `.txt`/`.md` upload + sample picker), and **Coordinated Transformation Choreography** (6 stages: Document scanning → Entity highlighting → Entity extraction → Relationship formation → Cluster assembly → Final graph reveal, always skippable).
- **Phase 3**: **Precise Network Mode** (D3 + Canvas2D, single managed `rAF` loop, offscreen glow sprites, cursor-anchored zoom), **Interactive Entity & Evidence Inspector**, and **Animated Relationship Paths** (`/api/path`).
- **Phase 4**: **Immersive Galaxy Mode** (R3F with `InstancedMesh` / merged geometries, data-driven nodes/edges only, camera fly-to), mode switching over the single canonical graph, and **Graph Analytics Panel**.
- **Phase 5**: Performance profiling, reduced-motion/low-quality toggle, deployment setup, and demo hardening.

---

## 9. Important Rules for the Next Developer / AI

1. **One Canonical Graph**: Galaxy Mode and Network Mode MUST share the exact same underlying `KnowledgeGraph` data. Switching modes must preserve selection, filters, and active paths without duplicating or mutating graph data.
2. **Data-Driven Visualization**: Never render fake decorative entities or relationships in Galaxy Mode. Atmospheric starfields/particles must be visually distinct and never masquerade as graph edges/nodes.
3. **Evidence-Backed Relationships**: Always surface source sentence quotes (`evidence[]`) and clearly distinguish `direct` extracted relationships from `cooccurrence` associations. Never present uncertain links as verified facts.
4. **Truthful, Skippable Choreography**: Transformation animations must map to actual pipeline stages and `sources` / `mentions` / `edges` / `clusters` data, and provide a Skip control.
5. **Performance Discipline**: Avoid excessive individual WebGL meshes, uncancelled `requestAnimationFrame` loops, or per-frame `shadowBlur`. Provide a reduced-motion / lower-quality option.
6. **Competition Reliability**: Keep `frontend/src/data/sampleGraph.ts` offline fallback working at all times so the demo never fails if the backend is unavailable.
7. **Preserve `synaptix-v2/`**: Do not delete or overwrite the original prototype.
8. **No Fabricated Results or Secrets**: Never commit `.venv/`, `node_modules/`, `.env`, or API keys, and only report test/build outputs that were actually executed.
