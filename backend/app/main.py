from __future__ import annotations

import asyncio
import uuid
from datetime import datetime, timezone

import networkx as nx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from app.data.samples import SAMPLE_DATASETS
from app.graph.analytics import enrich_graph_with_analytics, find_shortest_path
from app.nlp.extractor import (
    SPACY_MODEL_NAME,
    extract_entities_and_relations,
    is_spacy_loaded,
)
from app.schemas import (
    EngineMetadata,
    HealthResponse,
    IngestRequest,
    KnowledgeGraph,
    PathRequest,
    PathResponse,
)

app = FastAPI(
    title="SYNAPTIX Intelligence Engine",
    version="0.1.0",
    description="NLP extraction, evidence preservation, and NetworkX analytics API for SYNAPTIX.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:4173",
        "http://127.0.0.1:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def build_knowledge_graph(
    *,
    title: str,
    text: str,
    graph_id: str | None = None,
    source_id: str = "src_1",
    max_entities: int = 60,
    include_cooccurrence: bool = True,
) -> KnowledgeGraph:
    """Run full extraction and NetworkX enrichment synchronously."""
    source_doc, raw_nodes, edges, extract_stages = extract_entities_and_relations(
        text=text,
        source_id=source_id,
        source_title=title,
        max_entities=max_entities,
        include_cooccurrence=include_cooccurrence,
    )
    enriched_nodes, clusters, analytics, cluster_stage = enrich_graph_with_analytics(
        raw_nodes, edges
    )
    return KnowledgeGraph(
        id=graph_id or f"kg_{uuid.uuid4().hex[:10]}",
        title=title,
        generatedAt=datetime.now(timezone.utc).isoformat(),
        engine=EngineMetadata(
            nlp=f"spacy:{SPACY_MODEL_NAME}",
            graph=f"networkx:{nx.__version__}",
            mode="backend_spacy",
        ),
        sources=[source_doc],
        nodes=enriched_nodes,
        edges=edges,
        clusters=clusters,
        analytics=analytics,
        pipelineStages=[*extract_stages, cluster_stage],
    )


@app.get("/api/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    loaded = is_spacy_loaded()
    return HealthResponse(
        status="ok" if loaded else "degraded",
        service="synaptix-backend",
        spacyModel=SPACY_MODEL_NAME,
        spacyLoaded=loaded,
        networkxVersion=nx.__version__,
    )


@app.get("/api/samples")
async def list_samples() -> list[dict[str, str]]:
    return [
        {"id": key, "title": item["title"], "preview": item["text"][:160] + "..."}
        for key, item in SAMPLE_DATASETS.items()
    ]


@app.get("/api/samples/{sample_key}", response_model=KnowledgeGraph)
async def get_sample_graph(sample_key: str) -> KnowledgeGraph:
    dataset = SAMPLE_DATASETS.get(sample_key)
    if not dataset:
        raise HTTPException(status_code=404, detail=f"Unknown sample '{sample_key}'.")
    return await asyncio.to_thread(
        build_knowledge_graph,
        title=dataset["title"],
        text=dataset["text"],
        graph_id=dataset["id"],
        source_id=f"src_{sample_key}",
    )


@app.post("/api/ingest", response_model=KnowledgeGraph)
async def ingest_text(payload: IngestRequest) -> KnowledgeGraph:
    cleaned = payload.text.strip()
    if not cleaned:
        raise HTTPException(status_code=400, detail="Input text must not be empty.")
    try:
        return await asyncio.to_thread(
            build_knowledge_graph,
            title=payload.title.strip() or "Untitled Intelligence Note",
            text=cleaned,
            max_entities=payload.maxEntities,
            include_cooccurrence=payload.includeCooccurrence,
        )
    except OSError as exc:
        raise HTTPException(
            status_code=503,
            detail=f"spaCy model '{SPACY_MODEL_NAME}' is unavailable: {exc}",
        ) from exc


@app.post("/api/path", response_model=PathResponse)
async def compute_path(payload: PathRequest) -> PathResponse:
    return find_shortest_path(
        payload.graph,
        payload.sourceNodeId,
        payload.targetNodeId,
    )
