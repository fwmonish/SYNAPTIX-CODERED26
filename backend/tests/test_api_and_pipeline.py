from __future__ import annotations

import io

from fastapi.testclient import TestClient
from pypdf import PdfWriter

from app.main import app, build_knowledge_graph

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
