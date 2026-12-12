from __future__ import annotations

import math
import time
from collections import Counter

import networkx as nx

from app.schemas import (
    EntityType,
    GraphAnalytics,
    GraphCluster,
    GraphEdge,
    GraphNode,
    HubSummary,
    KnowledgeGraph,
    NodeMetrics,
    PathResponse,
    TransformationStageMeta,
)

ALL_ENTITY_TYPES: tuple[EntityType, ...] = (
    "Person",
    "Organisation",
    "Concept",
    "Place",
    "Technology",
    "Event",
    "Other",
)


def _build_projection(nodes: list[GraphNode], edges: list[GraphEdge]) -> nx.Graph:
    """Create an undirected NetworkX projection weighted by edge weight and confidence."""
    graph = nx.Graph()
    for node in nodes:
        graph.add_node(node.id, label=node.label, type=node.type)

    for edge in edges:
        if edge.source not in graph or edge.target not in graph or edge.source == edge.target:
            continue
        if graph.has_edge(edge.source, edge.target):
            existing = graph[edge.source][edge.target]
            existing["weight"] += edge.weight
            if edge.confidence > existing["best_confidence"]:
                existing["best_confidence"] = edge.confidence
                existing["best_edge_id"] = edge.id
        else:
            graph.add_edge(
                edge.source,
                edge.target,
                weight=float(edge.weight),
                best_confidence=edge.confidence,
                best_edge_id=edge.id,
                cost=max(0.05, 1.15 - edge.confidence),
            )
    return graph


def _compute_pagerank(
    projection: nx.Graph,
    alpha: float = 0.85,
    max_iter: int = 60,
    tol: float = 1e-6,
) -> dict[str, float]:
    """Pure-Python weighted PageRank (avoids requiring SciPy)."""
    nodes = list(projection.nodes)
    n = len(nodes)
    if n == 0:
        return {}
    if projection.number_of_edges() == 0:
        return {nid: 1.0 / n for nid in nodes}

    rank = {nid: 1.0 / n for nid in nodes}
    weighted_deg = {
        nid: sum(float(data.get("weight", 1.0)) for _, _, data in projection.edges(nid, data=True))
        for nid in nodes
    }
    base = (1.0 - alpha) / n

    for _ in range(max_iter):
        dangling_sum = sum(rank[nid] for nid in nodes if weighted_deg[nid] == 0.0)
        next_rank: dict[str, float] = {}
        diff = 0.0
        for nid in nodes:
            inbound = 0.0
            for neighbor in projection.neighbors(nid):
                deg = weighted_deg[neighbor]
                if deg > 0.0:
                    w = float(projection[neighbor][nid].get("weight", 1.0))
                    inbound += rank[neighbor] * (w / deg)
            val = base + alpha * (inbound + dangling_sum / n)
            next_rank[nid] = val
            diff += abs(val - rank[nid])
        rank = next_rank
        if diff < tol * n:
            break

    return rank


def enrich_graph_with_analytics(
    nodes: list[GraphNode],
    edges: list[GraphEdge],
) -> tuple[list[GraphNode], list[GraphCluster], GraphAnalytics, TransformationStageMeta]:
    """Compute NetworkX centrality, communities, and aggregate analytics."""
    t0 = time.perf_counter()
    projection = _build_projection(nodes, edges)
    node_count = projection.number_of_nodes()

    if node_count == 0:
        empty_dist: dict[EntityType, int] = {t: 0 for t in ALL_ENTITY_TYPES}
        analytics = GraphAnalytics(
            nodeCount=0,
            edgeCount=0,
            directEdgeCount=0,
            cooccurrenceEdgeCount=0,
            density=0.0,
            componentCount=0,
            clusterCount=0,
            topHubs=[],
            typeDistribution=empty_dist,
        )
        stage = TransformationStageMeta(
            stage="cluster_assemble",
            durationMs=round((time.perf_counter() - t0) * 1000, 2),
            itemCount=0,
        )
        return [], [], analytics, stage

    degree_map = dict(projection.degree())
    weighted_degree_map = dict(projection.degree(weight="weight"))
    betweenness_map = (
        nx.betweenness_centrality(projection, normalized=True)
        if node_count > 2
        else {nid: 0.0 for nid in projection.nodes}
    )

    pagerank_map = _compute_pagerank(projection)

    # Community detection
    if projection.number_of_edges() > 0:
        communities = list(
            nx.community.greedy_modularity_communities(projection, weight="weight")
        )
    else:
        communities = [{nid} for nid in projection.nodes]

    # Sort communities by size descending, then deterministically by smallest node ID
    communities.sort(key=lambda c: (-len(c), min(c)))

    node_lookup = {node.id: node for node in nodes}
    node_to_cluster: dict[str, str] = {}
    clusters: list[GraphCluster] = []

    for idx, community in enumerate(communities):
        cluster_id = f"cluster_{idx}"
        ordered_ids = sorted(
            community,
            key=lambda nid: (-pagerank_map.get(nid, 0.0), -degree_map.get(nid, 0), nid),
        )
        for nid in ordered_ids:
            node_to_cluster[nid] = cluster_id

        anchor_node = node_lookup[ordered_ids[0]]
        cluster_label = f"{anchor_node.label} Cluster" if len(ordered_ids) > 1 else anchor_node.label
        clusters.append(
            GraphCluster(
                id=cluster_id,
                label=cluster_label,
                nodeIds=ordered_ids,
                size=len(ordered_ids),
            )
        )

    enriched_nodes: list[GraphNode] = []
    for node in nodes:
        nid = node.id
        enriched_nodes.append(
            node.model_copy(
                update={
                    "clusterId": node_to_cluster.get(nid, "cluster_0"),
                    "metrics": NodeMetrics(
                        degree=int(degree_map.get(nid, 0)),
                        weightedDegree=round(float(weighted_degree_map.get(nid, 0.0)), 3),
                        betweenness=round(float(betweenness_map.get(nid, 0.0)), 4),
                        pageRank=round(float(pagerank_map.get(nid, 0.0)), 4),
                    ),
                }
            )
        )

    hub_candidates = sorted(
        enriched_nodes,
        key=lambda n: (-n.metrics.pageRank, -n.metrics.degree, -n.mentionCount, n.label),
    )[:5]
    top_hubs = [
        HubSummary(
            nodeId=n.id,
            label=n.label,
            degree=n.metrics.degree,
            pageRank=n.metrics.pageRank,
        )
        for n in hub_candidates
    ]

    type_counts = Counter(n.type for n in enriched_nodes)
    type_distribution: dict[EntityType, int] = {
        t: int(type_counts.get(t, 0)) for t in ALL_ENTITY_TYPES
    }

    direct_count = sum(1 for e in edges if e.category == "direct")
    cooccurrence_count = sum(1 for e in edges if e.category == "cooccurrence")

    analytics = GraphAnalytics(
        nodeCount=len(enriched_nodes),
        edgeCount=len(edges),
        directEdgeCount=direct_count,
        cooccurrenceEdgeCount=cooccurrence_count,
        density=round(float(nx.density(projection)), 4) if node_count > 1 else 0.0,
        componentCount=nx.number_connected_components(projection),
        clusterCount=len(clusters),
        topHubs=top_hubs,
        typeDistribution=type_distribution,
    )

    stage = TransformationStageMeta(
        stage="cluster_assemble",
        durationMs=round((time.perf_counter() - t0) * 1000, 2),
        itemCount=len(clusters),
    )

    return enriched_nodes, clusters, analytics, stage


def find_shortest_path(
    graph: KnowledgeGraph,
    source_node_id: str,
    target_node_id: str,
) -> PathResponse:
    """Compute the highest-confidence shortest path between two entities."""
    node_ids_set = {n.id for n in graph.nodes}
    if source_node_id not in node_ids_set or target_node_id not in node_ids_set:
        return PathResponse(
            found=False,
            sourceNodeId=source_node_id,
            targetNodeId=target_node_id,
            message="Source or target node ID not found in graph.",
        )

    if source_node_id == target_node_id:
        return PathResponse(
            found=True,
            sourceNodeId=source_node_id,
            targetNodeId=target_node_id,
            nodeIds=[source_node_id],
            edgeIds=[],
            hops=0,
            totalConfidence=1.0,
        )

    projection = _build_projection(graph.nodes, graph.edges)
    try:
        path_nodes = nx.shortest_path(
            projection,
            source=source_node_id,
            target=target_node_id,
            weight="cost",
        )
    except nx.NetworkXNoPath:
        return PathResponse(
            found=False,
            sourceNodeId=source_node_id,
            targetNodeId=target_node_id,
            message="No connecting path exists between the selected entities.",
        )

    edge_ids: list[str] = []
    confidences: list[float] = []
    for u, v in zip(path_nodes, path_nodes[1:]):
        data = projection[u][v]
        edge_ids.append(data["best_edge_id"])
        confidences.append(float(data["best_confidence"]))

    joint_confidence = round(math.prod(confidences), 4) if confidences else 0.0
    return PathResponse(
        found=True,
        sourceNodeId=source_node_id,
        targetNodeId=target_node_id,
        nodeIds=path_nodes,
        edgeIds=edge_ids,
        hops=len(path_nodes) - 1,
        totalConfidence=joint_confidence,
    )
