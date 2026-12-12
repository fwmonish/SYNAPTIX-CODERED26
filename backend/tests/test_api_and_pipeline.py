from __future__ import annotations

import asyncio
import io
import json
import threading
import time

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from pypdf import PdfWriter

from app import main as main_module
from app.main import app, build_knowledge_graph, nlp_limiter
from app.nlp.pdf_parser import MAX_EXTRACTED_CHARS, MAX_PDF_BYTES, MAX_PDF_PAGES

client = TestClient(app)


def test_health_endpoint() -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["spacyModel"] == "en_core_web_sm"
    assert data["spacyLoaded"] is True


def test_entity_extraction_and_sentence_offsets() -> None:
    text = (
        "Alan Turing developed ideas in computer science and artificial intelligence. "
        "The University of Cambridge supported Alan Turing."
    )
    graph = build_knowledge_graph(title="Offsets Test", text=text)

    assert len(graph.sources) == 1
    src = graph.sources[0]
    assert len(src.sentences) == 2

    for sent in src.sentences:
        assert src.text[sent.startChar:sent.endChar].strip() == sent.text

    labels_low = {node.label.lower() for node in graph.nodes}
    assert "alan turing" in labels_low
    assert "computer science" in labels_low
    assert "artificial intelligence" in labels_low
    assert "university of cambridge" in labels_low

    for node in graph.nodes:
        for mention in node.mentions:
            extracted_slice = src.text[mention.startChar:mention.endChar]
            assert extracted_slice.lower() == mention.surfaceForm.lower()


def test_duplicate_and_alias_deduplication() -> None:
    text = (
        "Ada Lovelace collaborated with Charles Babbage on the Analytical Engine. "
        "The Analytical Engine was a mechanical design proposed by Charles Babbage. "
        "Ada Lovelace's notes explained the Analytical Engine."
    )
    graph = build_knowledge_graph(title="Dedup Test", text=text)

    analytical_nodes = [
        n for n in graph.nodes if n.canonicalKey == "analytical engine"
    ]
    assert len(analytical_nodes) == 1
    assert analytical_nodes[0].mentionCount == 3

    lovelace_nodes = [n for n in graph.nodes if n.canonicalKey == "ada lovelace"]
    assert len(lovelace_nodes) == 1
    assert lovelace_nodes[0].mentionCount == 2


def test_relationship_evidence_and_cooccurrence_distinction() -> None:
    text = (
        "Grace Hopper pioneered compiler development and helped shape COBOL. "
        "Ada Lovelace, Charles Babbage, and Alan Turing shaped computing history."
    )
    graph = build_knowledge_graph(title="Relations Test", text=text)

    assert len(graph.edges) > 0
    direct_edges = [e for e in graph.edges if e.category == "direct"]
    cooc_edges = [e for e in graph.edges if e.category == "cooccurrence"]

    assert len(direct_edges) >= 1
    for edge in graph.edges:
        assert edge.verified is False
        assert len(edge.evidence) >= 1
        for ev in edge.evidence:
            assert ev.quote
            assert ev.sentenceId.startswith("sent_")
            assert 0.0 <= ev.confidence <= 1.0

    for edge in direct_edges:
        assert edge.extractionMethod in ("dependency_svo", "prepositional_pattern")
        assert edge.directed is True
        assert edge.confidence >= 0.65

    for edge in cooc_edges:
        assert edge.extractionMethod == "sentence_cooccurrence"
        assert edge.directed is False
        assert edge.confidence < 0.65


def test_networkx_analytics_and_pathfinding() -> None:
    sample_resp = client.get("/api/samples/computing_pioneers")
    assert sample_resp.status_code == 200
    graph_data = sample_resp.json()

    assert graph_data["analytics"]["nodeCount"] == len(graph_data["nodes"])
    assert graph_data["analytics"]["edgeCount"] == len(graph_data["edges"])
    assert graph_data["analytics"]["clusterCount"] >= 1
    assert len(graph_data["analytics"]["topHubs"]) >= 1

    # Pick two nodes that are connected in the sample dataset
    node_by_key = {n["canonicalKey"]: n["id"] for n in graph_data["nodes"]}
    src_id = node_by_key["ada lovelace"]
    dst_id = node_by_key["analytical engine"]

    path_resp = client.post(
        "/api/path",
        json={
            "graph": graph_data,
            "sourceNodeId": src_id,
            "targetNodeId": dst_id,
        },
    )
    assert path_resp.status_code == 200
    path = path_resp.json()
    assert path["found"] is True
    assert path["hops"] >= 1
    assert path["nodeIds"][0] == src_id
    assert path["nodeIds"][-1] == dst_id
    assert len(path["edgeIds"]) == path["hops"]


def test_ingest_validation_and_missing_path_node() -> None:
    empty_resp = client.post("/api/ingest", json={"title": "Empty", "text": "   "})
    assert empty_resp.status_code == 400

    ingest_resp = client.post(
        "/api/ingest",
        json={
            "title": "Quick Note",
            "text": "OpenAI released GPT models. Microsoft partnered with OpenAI.",
        },
    )
    assert ingest_resp.status_code == 200
    graph_data = ingest_resp.json()
    assert graph_data["engine"]["mode"] == "backend_spacy"
    assert len(graph_data["nodes"]) >= 2

    missing_path = client.post(
        "/api/path",
        json={
            "graph": graph_data,
            "sourceNodeId": "ent_nonexistent_1",
            "targetNodeId": "ent_nonexistent_2",
        },
    )
    assert missing_path.status_code == 200
    assert missing_path.json()["found"] is False


def _make_text_pdf_bytes(text: str) -> bytes:
    """Create a minimal valid single-page PDF 1.4 containing extractable text."""
    escaped = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    stream = f"BT /F1 12 Tf 72 720 Td ({escaped}) Tj ET".encode("latin-1")
    objects = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n",
        (
            b"3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
            b"/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\nendobj\n"
        ),
        b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
        (
            f"5 0 obj\n<< /Length {len(stream)} >>\nstream\n".encode("latin-1")
            + stream
            + b"\nendstream\nendobj\n"
        ),
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets: list[int] = [0]
    for obj in objects:
        offsets.append(len(out))
        out.extend(obj)
    xref_pos = len(out)
    out.extend(f"xref\n0 {len(offsets)}\n".encode("latin-1"))
    out.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode("latin-1"))
    out.extend(
        f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode(
            "latin-1"
        )
    )
    return bytes(out)


def test_pdf_ingest_success() -> None:
    pdf_bytes = _make_text_pdf_bytes(
        "Ada Lovelace collaborated with Charles Babbage on the Analytical Engine in London."
    )
    resp = client.post(
        "/api/ingest/pdf",
        files={"file": ("pioneers.pdf", pdf_bytes, "application/pdf")},
        data={"maxEntities": "30", "includeCooccurrence": "true"},
    )
    assert resp.status_code == 200
    data = resp.json()
    assert data["schemaVersion"] == "1.0.0"
    assert data["title"] == "pioneers"
    assert data["engine"]["mode"] == "backend_spacy"
    assert len(data["sources"]) == 1
    assert "Ada Lovelace" in data["sources"][0]["text"]
    labels_low = {n["label"].lower() for n in data["nodes"]}
    assert "ada lovelace" in labels_low
    assert "charles babbage" in labels_low
    assert len(data["edges"]) >= 1


def test_pdf_ingest_error_cases() -> None:
    # 1. Non-PDF extension
    wrong_ext = client.post(
        "/api/ingest/pdf",
        files={"file": ("notes.txt", b"hello world", "text/plain")},
    )
    assert wrong_ext.status_code == 400

    # 2. Empty file
    empty_pdf = client.post(
        "/api/ingest/pdf",
        files={"file": ("empty.pdf", b"", "application/pdf")},
    )
    assert empty_pdf.status_code == 400

    # 3. Invalid / corrupted bytes
    invalid_pdf = client.post(
        "/api/ingest/pdf",
        files={"file": ("corrupt.pdf", b"not a real pdf payload", "application/pdf")},
    )
    assert invalid_pdf.status_code == 400

    # 4. Blank PDF with no extractable text
    blank_writer = PdfWriter()
    blank_writer.add_blank_page(width=612, height=792)
    blank_buf = io.BytesIO()
    blank_writer.write(blank_buf)
    blank_resp = client.post(
        "/api/ingest/pdf",
        files={"file": ("blank.pdf", blank_buf.getvalue(), "application/pdf")},
    )
    assert blank_resp.status_code == 422

    # 5. Encrypted / password-protected PDF
    enc_writer = PdfWriter()
    enc_writer.add_blank_page(width=612, height=792)
    enc_writer.encrypt("secret-pass")
    enc_buf = io.BytesIO()
    enc_writer.write(enc_buf)
    enc_resp = client.post(
        "/api/ingest/pdf",
        files={"file": ("locked.pdf", enc_buf.getvalue(), "application/pdf")},
    )
    assert enc_resp.status_code == 422


def _make_multipage_text_pdf_bytes(pages: list[str]) -> bytes:
    """Build a valid multi-page PDF 1.4 with extractable text on each page."""
    # Object 1: Catalog, Object 2: Pages, Object 3: Font
    # Each page i uses objects (4 + 2*i) for Page and (5 + 2*i) for Contents
    kid_refs = " ".join(f"{4 + 2 * i} 0 R" for i in range(len(pages)))
    objects: list[bytes] = [
        b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n",
        f"2 0 obj\n<< /Type /Pages /Kids [{kid_refs}] /Count {len(pages)} >>\nendobj\n".encode(
            "latin-1"
        ),
        b"3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n",
    ]
    for i, text in enumerate(pages):
        page_obj_id = 4 + 2 * i
        stream_obj_id = 5 + 2 * i
        escaped = text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        stream = f"BT /F1 12 Tf 72 720 Td ({escaped}) Tj ET".encode("latin-1")
        objects.append(
            (
                f"{page_obj_id} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
                f"/Resources << /Font << /F1 3 0 R >> >> /Contents {stream_obj_id} 0 R >>\nendobj\n"
            ).encode("latin-1")
        )
        objects.append(
            f"{stream_obj_id} 0 obj\n<< /Length {len(stream)} >>\nstream\n".encode(
                "latin-1"
            )
            + stream
            + b"\nendstream\nendobj\n"
        )

    out = bytearray(b"%PDF-1.4\n")
    offsets: list[int] = [0]
    for obj in objects:
        offsets.append(len(out))
        out.extend(obj)
    xref_pos = len(out)
    out.extend(f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode("latin-1"))
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode("latin-1"))
    out.extend(
        f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode(
            "latin-1"
        )
    )
    return bytes(out)


def test_pdf_size_limit_boundary_and_rejection() -> None:
    base_pdf = _make_text_pdf_bytes(
        "Alan Turing worked at Bletchley Park on cryptography."
    )
    # 1. Valid PDF padded just below the 15 MB limit (trailing PDF comment padding)
    just_below_target = MAX_PDF_BYTES - 1024
    padding = b"\n%" + (b"a" * (just_below_target - len(base_pdf) - 2))
    below_pdf = base_pdf + padding
    assert len(below_pdf) < MAX_PDF_BYTES

    ok_resp = client.post(
        "/api/ingest/pdf",
        files={"file": ("near_limit.pdf", below_pdf, "application/pdf")},
    )
    assert ok_resp.status_code == 200
    assert any(
        n["canonicalKey"] == "alan turing" for n in ok_resp.json()["nodes"]
    )

    # 2. Upload exceeding the 15 MB limit rejected with HTTP 413
    oversized = b"%PDF-1.4\n" + (b"0" * MAX_PDF_BYTES)
    assert len(oversized) > MAX_PDF_BYTES
    too_big_resp = client.post(
        "/api/ingest/pdf",
        files={"file": ("oversized.pdf", oversized, "application/pdf")},
    )
    assert too_big_resp.status_code == 413


def test_pdf_excessive_pages_and_early_text_stop() -> None:
    # 1. Excessive page count (> MAX_PDF_PAGES) rejected with 413
    writer = PdfWriter()
    for _ in range(MAX_PDF_PAGES + 1):
        writer.add_blank_page(width=612, height=792)
    buf = io.BytesIO()
    writer.write(buf)
    many_pages_resp = client.post(
        "/api/ingest/pdf",
        files={"file": ("many_pages.pdf", buf.getvalue(), "application/pdf")},
    )
    assert many_pages_resp.status_code == 413

    # 2. Multi-page PDF exceeding 50,000 extracted chars stops early & caps text cleanly
    chunk_sentence = "Ada Lovelace collaborated with Charles Babbage on the Analytical Engine. " * 25
    pages = [chunk_sentence for _ in range(40)]  # > 70,000 chars total, < 100 pages
    big_text_pdf = _make_multipage_text_pdf_bytes(pages)
    capped_resp = client.post(
        "/api/ingest/pdf",
        files={"file": ("long_text.pdf", big_text_pdf, "application/pdf")},
    )
    assert capped_resp.status_code == 200
    src_text = capped_resp.json()["sources"][0]["text"]
    assert len(src_text) == MAX_EXTRACTED_CHARS


def test_path_endpoint_bounds_and_oversized_rejection() -> None:
    base_graph = client.get("/api/samples/computing_pioneers").json()

    # Oversized nodes list (> MAX_PATH_NODES) rejected with 413
    many_nodes = []
    template_node = base_graph["nodes"][0]
    for i in range(main_module.MAX_PATH_NODES + 1):
        node_copy = dict(template_node)
        node_copy["id"] = f"ent_n_{i}"
        node_copy["label"] = f"Entity {i}"
        node_copy["canonicalKey"] = f"entity {i}"
        many_nodes.append(node_copy)

    oversized_nodes_graph = dict(base_graph)
    oversized_nodes_graph["nodes"] = many_nodes
    resp_nodes = client.post(
        "/api/path",
        json={
            "graph": oversized_nodes_graph,
            "sourceNodeId": "ent_n_0",
            "targetNodeId": "ent_n_1",
        },
    )
    assert resp_nodes.status_code == 413

    # Oversized edges list (> MAX_PATH_EDGES) rejected with 413
    template_edge = base_graph["edges"][0]
    many_edges = []
    for i in range(main_module.MAX_PATH_EDGES + 1):
        edge_copy = dict(template_edge)
        edge_copy["id"] = f"edge_n_{i}"
        many_edges.append(edge_copy)

    oversized_edges_graph = dict(base_graph)
    oversized_edges_graph["edges"] = many_edges
    resp_edges = client.post(
        "/api/path",
        json={
            "graph": oversized_edges_graph,
            "sourceNodeId": base_graph["nodes"][0]["id"],
            "targetNodeId": base_graph["nodes"][1]["id"],
        },
    )
    assert resp_edges.status_code == 413

    # Oversized auxiliary sources list (> 20) rejected with 422
    oversized_sources_graph = dict(base_graph)
    oversized_sources_graph["sources"] = [base_graph["sources"][0]] * 21
    resp_sources = client.post(
        "/api/path",
        json={
            "graph": oversized_sources_graph,
            "sourceNodeId": base_graph["nodes"][0]["id"],
            "targetNodeId": base_graph["nodes"][1]["id"],
        },
    )
    assert resp_sources.status_code == 422


def test_nlp_concurrency_overload_returns_429() -> None:
    prev_in_flight = nlp_limiter._in_flight
    try:
        nlp_limiter._in_flight = nlp_limiter.max_total
        resp = client.post(
            "/api/ingest",
            json={
                "title": "Busy Test",
                "text": "OpenAI partnered with Microsoft in San Francisco.",
            },
        )
        assert resp.status_code == 429
        assert "Retry-After" in resp.headers

        sample_resp = client.get("/api/samples/computing_pioneers")
        assert sample_resp.status_code == 429
        assert "Retry-After" in sample_resp.headers
    finally:
        nlp_limiter._in_flight = prev_in_flight


def test_dense_sentence_cooccurrence_performance_and_direct_precedence() -> None:
    # Single dense sentence with 30 distinct entities + direct syntactic relation
    orgs = [f"TechCorp{i}" for i in range(30)]
    dense_text = (
        "Ada Lovelace collaborated with Charles Babbage on the Analytical Engine alongside "
        + ", ".join(orgs)
        + "."
    )
    t0 = time.perf_counter()
    graph = build_knowledge_graph(title="Dense Test", text=dense_text, max_entities=60)
    elapsed = time.perf_counter() - t0

    assert elapsed < 5.0
    # Verify direct edges are preserved and never duplicated by a co-occurrence edge
    direct_pairs = {
        frozenset({e.source, e.target})
        for e in graph.edges
        if e.category == "direct"
    }
    cooc_pairs = {
        frozenset({e.source, e.target})
        for e in graph.edges
        if e.category == "cooccurrence"
    }
    assert len(direct_pairs) >= 1
    assert direct_pairs.isdisjoint(cooc_pairs)
    assert all(e.verified is False for e in graph.edges)


def test_sanitized_error_responses_hide_internals(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # 1. Corrupt PDF with %PDF- header must not leak internal pypdf trace/details
    corrupt_with_header = b"%PDF-1.4\n<< /Broken xref /SecretInternalPath >>"
    pdf_resp = client.post(
        "/api/ingest/pdf",
        files={"file": ("broken.pdf", corrupt_with_header, "application/pdf")},
    )
    assert pdf_resp.status_code == 400
    detail = pdf_resp.json()["detail"]
    assert "SecretInternalPath" not in detail
    assert "Traceback" not in detail

    # 2. Simulated OSError on /api/ingest must not leak filesystem path
    def _boom(**_kwargs):
        raise OSError("C:\\internal\\secret\\spacy_path\\model_missing")

    monkeypatch.setattr(main_module, "build_knowledge_graph", _boom)
    ingest_resp = client.post(
        "/api/ingest",
        json={"title": "Err Test", "text": "Alan Turing worked at Cambridge."},
    )
    assert ingest_resp.status_code == 503
    assert "C:\\internal" not in ingest_resp.json()["detail"]
    assert "spacy_path" not in ingest_resp.json()["detail"]


def test_security_headers_and_cors_policy() -> None:
    resp = client.get(
        "/api/health",
        headers={"Origin": "http://localhost:5173"},
    )
    assert resp.status_code == 200
    assert resp.headers.get("x-content-type-options") == "nosniff"
    assert resp.headers.get("x-frame-options") == "DENY"
    assert resp.headers.get("referrer-policy") == "strict-origin-when-cross-origin"
    assert "default-src 'none'" in resp.headers.get("content-security-policy", "")
    # HSTS must NOT be applied by default on local HTTP
    assert "strict-transport-security" not in resp.headers
    # Credentialed CORS must be disabled
    assert resp.headers.get("access-control-allow-credentials") != "true"
    assert resp.headers.get("access-control-allow-origin") == "http://localhost:5173"

    # Disallowed origin must NOT receive Access-Control-Allow-Origin
    disallowed = client.get(
        "/api/health",
        headers={"Origin": "https://untrusted.example"},
    )
    assert disallowed.status_code == 200
    assert "access-control-allow-origin" not in disallowed.headers


def test_chunked_missing_content_length_enforcement_and_headers() -> None:
    # 1. Normal streamed request without Content-Length remains usable by FastAPI
    normal_body = json.dumps(
        {
            "title": "Streamed Normal",
            "text": "Alan Turing worked at Cambridge on computer science.",
        }
    ).encode("utf-8")

    def _small_chunks():
        mid = len(normal_body) // 2
        yield normal_body[:mid]
        yield normal_body[mid:]

    ok_resp = client.post(
        "/api/ingest",
        content=_small_chunks(),
        headers={"Content-Type": "application/json"},
    )
    assert ok_resp.status_code == 200
    assert ok_resp.json()["title"] == "Streamed Normal"

    # 2. Oversized streamed request without Content-Length rejected with 413 + security headers
    def _oversized_chunks():
        yield b'{"title":"Huge","text":"'
        chunk = b"a" * 32768
        for _ in range(10):  # 320 KB > 256 KB limit
            yield chunk
        yield b'"}'

    big_resp = client.post(
        "/api/ingest",
        content=_oversized_chunks(),
        headers={"Content-Type": "application/json"},
    )
    assert big_resp.status_code == 413
    assert big_resp.headers.get("x-content-type-options") == "nosniff"
    assert big_resp.headers.get("x-frame-options") == "DENY"
    assert big_resp.headers.get("referrer-policy") == "strict-origin-when-cross-origin"
    assert "default-src 'none'" in big_resp.headers.get("content-security-policy", "")


def test_oversized_multipart_pdf_rejected_at_asgi_layer_with_headers() -> None:
    # Exceeds MAX_MULTIPART_PDF_BYTES (15 MB + 256 KB) via chunked stream without Content-Length
    boundary = b"----synaptixtestboundary"

    def _huge_multipart():
        yield (
            b"--"
            + boundary
            + b'\r\nContent-Disposition: form-data; name="file"; filename="huge.pdf"\r\n'
            + b"Content-Type: application/pdf\r\n\r\n%PDF-1.4\n"
        )
        block = b"0" * (256 * 1024)
        for _ in range(63):  # ~15.75 MB > MAX_MULTIPART_PDF_BYTES
            yield block
        yield b"\r\n--" + boundary + b"--\r\n"

    resp = client.post(
        "/api/ingest/pdf",
        content=_huge_multipart(),
        headers={"Content-Type": f"multipart/form-data; boundary={boundary.decode()}"},
    )
    assert resp.status_code == 413
    assert resp.headers.get("x-content-type-options") == "nosniff"
    assert resp.headers.get("x-frame-options") == "DENY"


def test_nlp_limiter_does_not_release_slot_while_thread_running_after_cancel() -> None:
    async def _exercise_cancellation() -> None:
        limiter = main_module._NlpConcurrencyLimiter(max_concurrent=1, max_queued=0)
        started = threading.Event()
        release = threading.Event()

        def _slow_job() -> str:
            started.set()
            release.wait(timeout=5.0)
            return "done"

        task = asyncio.create_task(limiter.run_in_thread(_slow_job))
        while not started.is_set():
            await asyncio.sleep(0.01)

        # Cancel the awaiting coroutine while the worker thread is still running
        task.cancel()
        with pytest.raises(asyncio.CancelledError):
            await task

        # Slot MUST still be held while the worker thread has not exited
        assert limiter._in_flight == 1
        with pytest.raises(HTTPException) as exc_info:
            await limiter.run_in_thread(lambda: "second")
        assert exc_info.value.status_code == 429

        # Let the worker thread finish, then verify capacity is cleanly released
        release.set()
        for _ in range(100):
            if limiter._in_flight == 0:
                break
            await asyncio.sleep(0.01)

        assert limiter._in_flight == 0
        result = await limiter.run_in_thread(lambda: "recovered")
        assert result == "recovered"

    asyncio.run(_exercise_cancellation())


def test_concurrent_body_buffering_admission_rejection_and_recovery(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async def _run_asgi_scenarios() -> None:
        limiter = main_module._BodyBufferingLimiter(max_concurrent=1)
        monkeypatch.setattr(main_module, "body_buffering_limiter", limiter)

        async def _dummy_app(_scope, receive, send) -> None:
            msg = await receive()
            body = msg.get("body", b"")
            await send(
                {
                    "type": "http.response.start",
                    "status": 200,
                    "headers": [(b"content-type", b"application/json")],
                }
            )
            await send({"type": "http.response.body", "body": body})

        mw = main_module.SecurityAndBodyLimitMiddleware(_dummy_app)

        def _make_scope(path: str = "/api/ingest") -> dict:
            return {
                "type": "http",
                "method": "POST",
                "path": path,
                "scheme": "http",
                "headers": [(b"content-type", b"application/json")],
            }

        # 1. Admission + concurrent 429 rejection with security headers while first request is mid-buffer
        chunk1_read = asyncio.Event()
        release_chunk2 = asyncio.Event()
        first_responses: list[dict] = []

        step = 0

        async def _slow_receive() -> dict:
            nonlocal step
            step += 1
            if step == 1:
                chunk1_read.set()
                return {"type": "http.request", "body": b'{"ok":', "more_body": True}
            await release_chunk2.wait()
            return {"type": "http.request", "body": b"true}", "more_body": False}

        async def _collect_first(msg: dict) -> None:
            first_responses.append(msg)

        first_task = asyncio.create_task(
            mw(_make_scope(), _slow_receive, _collect_first)
        )
        await chunk1_read.wait()
        assert limiter._active == 1

        # Second concurrent POST must be rejected immediately with 429 + Retry-After + security headers
        second_responses: list[dict] = []

        async def _second_receive() -> dict:
            return {"type": "http.request", "body": b"{}", "more_body": False}

        async def _collect_second(msg: dict) -> None:
            second_responses.append(msg)

        await mw(_make_scope(), _second_receive, _collect_second)
        start_429 = second_responses[0]
        assert start_429["status"] == 429
        hdrs_429 = {k.lower(): v for k, v in start_429["headers"]}
        assert hdrs_429.get(b"retry-after") == b"2"
        assert hdrs_429.get(b"x-content-type-options") == b"nosniff"
        assert hdrs_429.get(b"x-frame-options") == b"DENY"
        assert b"default-src 'none'" in hdrs_429.get(b"content-security-policy", b"")

        # Complete first request and confirm slot recovery + replayed body integrity
        release_chunk2.set()
        await first_task
        assert first_responses[0]["status"] == 200
        assert first_responses[1]["body"] == b'{"ok":true}'
        assert limiter._active == 0

        # 2. Slot recovery on oversized 413 request
        oversized_responses: list[dict] = []

        async def _oversized_receive() -> dict:
            return {
                "type": "http.request",
                "body": b"x" * (main_module.MAX_JSON_INGEST_BYTES + 1),
                "more_body": False,
            }

        async def _collect_oversized(msg: dict) -> None:
            oversized_responses.append(msg)

        await mw(_make_scope(), _oversized_receive, _collect_oversized)
        assert oversized_responses[0]["status"] == 413
        hdrs_413 = {k.lower(): v for k, v in oversized_responses[0]["headers"]}
        assert hdrs_413.get(b"x-content-type-options") == b"nosniff"
        assert limiter._active == 0

        # 3. Slot recovery on client disconnect mid-stream
        async def _disconnect_receive() -> dict:
            return {"type": "http.disconnect"}

        async def _noop_send(_msg: dict) -> None:
            return None

        await mw(_make_scope(), _disconnect_receive, _noop_send)
        assert limiter._active == 0

        # 4. Slot recovery on unexpected receive exception
        async def _error_receive() -> dict:
            raise RuntimeError("simulated stream failure")

        with pytest.raises(RuntimeError, match="simulated stream failure"):
            await mw(_make_scope(), _error_receive, _noop_send)
        assert limiter._active == 0

    asyncio.run(_run_asgi_scenarios())


def test_cross_origin_early_413_and_429_include_cors_for_allowed_origins(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # 1. Early 413 with allowed Origin receives CORS + security headers
    oversized_json = b'{"title":"Big","text":"' + (b"a" * (260 * 1024)) + b'"}'
    allowed_413 = client.post(
        "/api/ingest",
        content=oversized_json,
        headers={
            "Content-Type": "application/json",
            "Origin": "http://localhost:5173",
        },
    )
    assert allowed_413.status_code == 413
    assert allowed_413.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert allowed_413.headers.get("access-control-allow-credentials") != "true"
    assert allowed_413.headers.get("x-content-type-options") == "nosniff"
    assert allowed_413.headers.get("x-frame-options") == "DENY"

    # 2. Early 413 with disallowed Origin omits Access-Control-Allow-Origin
    disallowed_413 = client.post(
        "/api/ingest",
        content=oversized_json,
        headers={
            "Content-Type": "application/json",
            "Origin": "https://untrusted.example",
        },
    )
    assert disallowed_413.status_code == 413
    assert "access-control-allow-origin" not in disallowed_413.headers
    assert disallowed_413.headers.get("x-frame-options") == "DENY"

    # 3. Early 429 from body_buffering_limiter saturation includes CORS for allowed Origin
    saturated_limiter = main_module._BodyBufferingLimiter(max_concurrent=1)
    assert saturated_limiter.try_acquire() is True
    monkeypatch.setattr(main_module, "body_buffering_limiter", saturated_limiter)

    allowed_429 = client.post(
        "/api/ingest",
        json={"title": "Busy", "text": "Alan Turing worked at Cambridge."},
        headers={"Origin": "http://localhost:5173"},
    )
    assert allowed_429.status_code == 429
    assert allowed_429.headers.get("retry-after") == "2"
    assert allowed_429.headers.get("access-control-allow-origin") == "http://localhost:5173"
    assert allowed_429.headers.get("x-content-type-options") == "nosniff"
    assert allowed_429.headers.get("x-frame-options") == "DENY"

    # 4. Early 429 with disallowed Origin omits Access-Control-Allow-Origin
    disallowed_429 = client.post(
        "/api/ingest",
        json={"title": "Busy", "text": "Alan Turing worked at Cambridge."},
        headers={"Origin": "https://untrusted.example"},
    )
    assert disallowed_429.status_code == 429
    assert "access-control-allow-origin" not in disallowed_429.headers

    saturated_limiter.release()
