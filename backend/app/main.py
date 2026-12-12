from __future__ import annotations

import asyncio
import functools
import logging
import os
import uuid
from datetime import datetime, timezone
from functools import lru_cache
from typing import Any, Callable, TypeVar

import networkx as nx
from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.data.samples import SAMPLE_DATASETS
from app.graph.analytics import enrich_graph_with_analytics, find_shortest_path
from app.nlp.extractor import (
    SPACY_MODEL_NAME,
    extract_entities_and_relations,
    is_spacy_loaded,
)
from app.nlp.pdf_parser import (
    MAX_PDF_BYTES,
    PDF_READ_CHUNK_BYTES,
    PdfExtractionError,
    extract_text_from_pdf_bytes,
)
from app.schemas import (
    EngineMetadata,
    HealthResponse,
    IngestRequest,
    KnowledgeGraph,
    PathRequest,
    PathResponse,
)

logger = logging.getLogger("synaptix.api")
T = TypeVar("T")

# Environment-driven security & runtime configuration
SYNAPTIX_ENV = os.getenv("SYNAPTIX_ENV", "development").strip().lower()
IS_PRODUCTION = SYNAPTIX_ENV == "production"

_default_docs = "false" if IS_PRODUCTION else "true"
ENABLE_DOCS = os.getenv("SYNAPTIX_ENABLE_DOCS", _default_docs).strip().lower() == "true"
ENABLE_HSTS = os.getenv("SYNAPTIX_ENABLE_HSTS", "false").strip().lower() == "true"

DEFAULT_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]


def _parse_cors_origins() -> list[str]:
    raw = os.getenv("SYNAPTIX_CORS_ORIGINS", "").strip()
    if not raw:
        return list(DEFAULT_CORS_ORIGINS)
    origins = [o.strip().rstrip("/") for o in raw.split(",") if o.strip()]
    return origins or list(DEFAULT_CORS_ORIGINS)


# Request & graph resource bounds (sized generously above normal app output: maxEntities <= 150)
MAX_JSON_INGEST_BYTES = 256 * 1024  # 256 KB (IngestRequest text limit is 50,000 chars)
MAX_JSON_PATH_BYTES = 4 * 1024 * 1024  # 4 MB for canonical KnowledgeGraph payloads
# 15 MB PDF + 256 KB headroom for multipart boundaries and form fields
MAX_MULTIPART_PDF_BYTES = MAX_PDF_BYTES + 256 * 1024
MAX_PATH_NODES = 250
MAX_PATH_EDGES = 2500

POST_BODY_LIMITS: dict[str, tuple[int, str]] = {
    "/api/ingest": (
        MAX_JSON_INGEST_BYTES,
        "Request payload exceeds the 256 KB limit.",
    ),
    "/api/path": (
        MAX_JSON_PATH_BYTES,
        "Graph payload exceeds the 4 MB limit.",
    ),
    "/api/ingest/pdf": (
        MAX_MULTIPART_PDF_BYTES,
        "Multipart PDF upload exceeds the 15 MB limit.",
    ),
}

# Bounded concurrency for CPU-heavy NLP work & POST request-body buffering
MAX_CONCURRENT_NLP = max(1, int(os.getenv("SYNAPTIX_MAX_CONCURRENT_NLP", "4")))
MAX_QUEUED_NLP = max(0, int(os.getenv("SYNAPTIX_MAX_QUEUED_NLP", "4")))
MAX_CONCURRENT_BODY_BUFFERS = max(
    1, int(os.getenv("SYNAPTIX_MAX_CONCURRENT_BODY_BUFFERS", "4"))
)


class _BodyBufferingLimiter:
    """Bounds concurrent in-memory POST request-body buffering across protected routes."""

    def __init__(self, max_concurrent: int) -> None:
        self.max_concurrent = max_concurrent
        self._active = 0

    def try_acquire(self) -> bool:
        if self._active >= self.max_concurrent:
            return False
        self._active += 1
        return True

    def release(self) -> None:
        if self._active > 0:
            self._active -= 1


body_buffering_limiter = _BodyBufferingLimiter(MAX_CONCURRENT_BODY_BUFFERS)


class _NlpConcurrencyLimiter:
    """Bounds both active and queued NLP worker-thread jobs, even on client cancellation."""

    def __init__(self, max_concurrent: int, max_queued: int) -> None:
        self.max_concurrent = max_concurrent
        self.max_total = max_concurrent + max_queued
        self._in_flight = 0
        self._semaphore = asyncio.Semaphore(max_concurrent)

    async def run_in_thread(
        self, func: Callable[..., T], /, *args: Any, **kwargs: Any
    ) -> T:
        """Run CPU-bound work in a thread without releasing capacity until the thread finishes."""
        if self._in_flight >= self.max_total:
            raise HTTPException(
                status_code=429,
                detail="Intelligence engine is busy. Please retry shortly.",
                headers={"Retry-After": "2"},
            )

        self._in_flight += 1
        try:
            await self._semaphore.acquire()
        except BaseException:
            self._in_flight -= 1
            raise

        loop = asyncio.get_running_loop()
        bound_call = functools.partial(func, *args, **kwargs)
        try:
            future = loop.run_in_executor(None, bound_call)
        except BaseException:
            self._semaphore.release()
            self._in_flight -= 1
            raise

        def _release_on_thread_done(_fut: asyncio.Future[Any]) -> None:
            self._semaphore.release()
            self._in_flight -= 1

        # Capacity is released ONLY when the worker thread actually completes,
        # even if the awaiting request coroutine is cancelled on client disconnect.
        future.add_done_callback(_release_on_thread_done)
        return await asyncio.shield(future)


class SecurityAndBodyLimitMiddleware:
    """Pure ASGI middleware enforcing streaming body limits and consistent security headers."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    @staticmethod
    def _security_headers(scope: Scope) -> list[tuple[bytes, bytes]]:
        path = scope.get("path", "")
        headers: list[tuple[bytes, bytes]] = [
            (b"x-content-type-options", b"nosniff"),
            (b"x-frame-options", b"DENY"),
            (b"referrer-policy", b"strict-origin-when-cross-origin"),
            (b"permissions-policy", b"camera=(), microphone=(), geolocation=()"),
        ]
        if path.startswith("/api/"):
            headers.append(
                (
                    b"content-security-policy",
                    b"default-src 'none'; frame-ancestors 'none'",
                )
            )

        if ENABLE_HSTS:
            req_headers = dict(scope.get("headers", ()))
            forwarded_proto = (
                req_headers.get(b"x-forwarded-proto", b"").decode("latin-1").lower()
            )
            is_https = scope.get("scheme") == "https" or forwarded_proto == "https"
            if is_https:
                headers.append(
                    (
                        b"strict-transport-security",
                        b"max-age=31536000; includeSubDomains",
                    )
                )
        return headers

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        sec_headers = self._security_headers(scope)

        async def send_with_security_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                raw_headers = list(message.get("headers", []))
                existing_keys = {k.lower() for k, _ in raw_headers}
                for key, value in sec_headers:
                    if key not in existing_keys:
                        raw_headers.append((key, value))
                message = {**message, "headers": raw_headers}
            await send(message)

        limit_entry = (
            POST_BODY_LIMITS.get(scope.get("path", ""))
            if scope.get("method") == "POST"
            else None
        )

        if limit_entry is not None:
            max_bytes, err_detail = limit_entry
            req_headers = dict(scope.get("headers", ()))
            cl_raw = req_headers.get(b"content-length")
            if cl_raw is not None:
                try:
                    if int(cl_raw.decode("latin-1").strip()) > max_bytes:
                        resp = JSONResponse(
                            status_code=413, content={"detail": err_detail}
                        )
                        await resp(scope, receive, send_with_security_headers)
                        return
                except ValueError:
                    resp = JSONResponse(
                        status_code=400,
                        content={"detail": "Invalid Content-Length header."},
                    )
                    await resp(scope, receive, send_with_security_headers)
                    return

            if not body_buffering_limiter.try_acquire():
                resp = JSONResponse(
                    status_code=429,
                    content={
                        "detail": "Too many concurrent upload or graph requests. Please retry shortly."
                    },
                    headers={"Retry-After": "2"},
                )
                await resp(scope, receive, send_with_security_headers)
                return

            try:
                chunks: list[bytes] = []
                bytes_received = 0
                while True:
                    message = await receive()
                    if message["type"] == "http.disconnect":
                        return
                    if message["type"] == "http.request":
                        body_chunk = message.get("body", b"")
                        if body_chunk:
                            bytes_received += len(body_chunk)
                            if bytes_received > max_bytes:
                                resp = JSONResponse(
                                    status_code=413, content={"detail": err_detail}
                                )
                                await resp(scope, receive, send_with_security_headers)
                                return
                            chunks.append(body_chunk)
                        if not message.get("more_body", False):
                            break

                buffered_body = b"".join(chunks)
                chunks.clear()
                body_sent = False

                async def replay_receive() -> Message:
                    nonlocal body_sent
                    if not body_sent:
                        body_sent = True
                        return {
                            "type": "http.request",
                            "body": buffered_body,
                            "more_body": False,
                        }
                    return await receive()

                await self.app(scope, replay_receive, send_with_security_headers)
            finally:
                body_buffering_limiter.release()
            return

        await self.app(scope, receive, send_with_security_headers)


nlp_limiter = _NlpConcurrencyLimiter(MAX_CONCURRENT_NLP, MAX_QUEUED_NLP)

app = FastAPI(
    title="SYNAPTIX Intelligence Engine",
    version="0.1.0",
    description="NLP extraction, evidence preservation, and NetworkX analytics API for SYNAPTIX.",
    docs_url="/docs" if ENABLE_DOCS else None,
    redoc_url="/redoc" if ENABLE_DOCS else None,
    openapi_url="/openapi.json" if ENABLE_DOCS else None,
)

# Register SecurityAndBodyLimitMiddleware inside CORSMiddleware so early 413/429
# responses still receive valid CORS headers for allowed origins while rejecting
# oversized/excess-concurrent bodies before multipart parsing or Pydantic validation.
app.add_middleware(SecurityAndBodyLimitMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=_parse_cors_origins(),
    allow_credentials=False,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "Accept"],
)


async def _read_upload_bounded(file: UploadFile, max_bytes: int) -> bytes:
    """Stream an uploaded file in bounded chunks and enforce the 15 MB file limit."""
    chunks: list[bytes] = []
    total = 0
    try:
        while True:
            chunk = await file.read(PDF_READ_CHUNK_BYTES)
            if not chunk:
                break
            total += len(chunk)
            if total > max_bytes:
                raise HTTPException(
                    status_code=413,
                    detail="PDF file exceeds the 15 MB size limit.",
                )
            chunks.append(chunk)
        return b"".join(chunks)
    finally:
        await file.close()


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


@lru_cache(maxsize=8)
def _build_cached_sample_graph(sample_key: str) -> KnowledgeGraph:
    """Compute and cache a built-in sample KnowledgeGraph synchronously."""
    dataset = SAMPLE_DATASETS[sample_key]
    return build_knowledge_graph(
        title=dataset["title"],
        text=dataset["text"],
        graph_id=dataset["id"],
        source_id=f"src_{sample_key}",
    )


@app.get("/api/health", response_model=HealthResponse)
def health_check() -> HealthResponse:
    loaded = is_spacy_loaded()
    return HealthResponse(
        status="ok" if loaded else "degraded",
        service="synaptix-backend",
        spacyModel="configured" if IS_PRODUCTION else SPACY_MODEL_NAME,
        spacyLoaded=loaded,
        networkxVersion="redacted" if IS_PRODUCTION else nx.__version__,
    )


@app.get("/api/samples")
async def list_samples() -> list[dict[str, str]]:
    return [
        {"id": key, "title": item["title"], "preview": item["text"][:160] + "..."}
        for key, item in SAMPLE_DATASETS.items()
    ]


@app.get("/api/samples/{sample_key}", response_model=KnowledgeGraph)
async def get_sample_graph(sample_key: str) -> KnowledgeGraph:
    if sample_key not in SAMPLE_DATASETS:
        raise HTTPException(
            status_code=404, detail="Requested sample dataset was not found."
        )
    try:
        cached = await nlp_limiter.run_in_thread(
            _build_cached_sample_graph, sample_key
        )
        return cached.model_copy(deep=True)
    except OSError:
        logger.exception("spaCy model unavailable while loading sample '%s'", sample_key)
        raise HTTPException(
            status_code=503,
            detail="NLP extraction model is currently unavailable.",
        ) from None


@app.post("/api/ingest", response_model=KnowledgeGraph)
async def ingest_text(payload: IngestRequest) -> KnowledgeGraph:
    cleaned = payload.text.strip()
    if not cleaned:
        raise HTTPException(status_code=400, detail="Input text must not be empty.")
    try:
        return await nlp_limiter.run_in_thread(
            build_knowledge_graph,
            title=payload.title.strip() or "Untitled Intelligence Note",
            text=cleaned,
            max_entities=payload.maxEntities,
            include_cooccurrence=payload.includeCooccurrence,
        )
    except OSError:
        logger.exception("spaCy model unavailable during text ingestion")
        raise HTTPException(
            status_code=503,
            detail="NLP extraction model is currently unavailable.",
        ) from None


def _extract_pdf_and_build_graph(
    *,
    raw_bytes: bytes,
    resolved_title: str,
    max_entities: int,
    include_cooccurrence: bool,
) -> KnowledgeGraph:
    extracted_text = extract_text_from_pdf_bytes(raw_bytes)
    return build_knowledge_graph(
        title=resolved_title,
        text=extracted_text,
        max_entities=max_entities,
        include_cooccurrence=include_cooccurrence,
    )


@app.post("/api/ingest/pdf", response_model=KnowledgeGraph)
async def ingest_pdf(
    file: UploadFile = File(...),
    title: str | None = Form(default=None),
    maxEntities: int = Form(default=60, ge=5, le=150),
    includeCooccurrence: bool = Form(default=True),
) -> KnowledgeGraph:
    filename = (file.filename or "").strip()
    if filename and not filename.lower().endswith(".pdf"):
        await file.close()
        raise HTTPException(
            status_code=400,
            detail="Only .pdf files are accepted on this endpoint.",
        )

    raw_bytes = await _read_upload_bounded(file, MAX_PDF_BYTES)
    resolved_title = (
        title.strip()
        if title and title.strip()
        else (os.path.splitext(filename)[0] if filename else "Uploaded PDF Document")
    )[:200]

    try:
        return await nlp_limiter.run_in_thread(
            _extract_pdf_and_build_graph,
            raw_bytes=raw_bytes,
            resolved_title=resolved_title,
            max_entities=maxEntities,
            include_cooccurrence=includeCooccurrence,
        )
    except PdfExtractionError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from None
    except OSError:
        logger.exception("spaCy model unavailable during PDF ingestion")
        raise HTTPException(
            status_code=503,
            detail="NLP extraction model is currently unavailable.",
        ) from None


@app.post("/api/path", response_model=PathResponse)
async def compute_path(payload: PathRequest) -> PathResponse:
    if len(payload.graph.nodes) > MAX_PATH_NODES:
        raise HTTPException(
            status_code=413,
            detail=f"Graph exceeds maximum supported node count ({MAX_PATH_NODES}) for pathfinding.",
        )
    if len(payload.graph.edges) > MAX_PATH_EDGES:
        raise HTTPException(
            status_code=413,
            detail=f"Graph exceeds maximum supported edge count ({MAX_PATH_EDGES}) for pathfinding.",
        )
    return await asyncio.to_thread(
        find_shortest_path,
        payload.graph,
        payload.sourceNodeId,
        payload.targetNodeId,
    )
