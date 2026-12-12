from __future__ import annotations

from fastapi.testclient import TestClient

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
