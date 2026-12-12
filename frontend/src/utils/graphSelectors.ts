import type { GraphEdge, GraphNode, KnowledgeGraph } from '../types/graph';
import type { GraphFilters } from '../store/useGraphStore';

export interface FilteredGraphView {
  nodes: GraphNode[];
  edges: GraphEdge[];
  nodeIdSet: Set<string>;
  matchingSearchIds: Set<string>;
}

/**
 * Derive a filtered view from the canonical KnowledgeGraph without mutating it.
 * Both Galaxy Mode and Network Mode consume this exact projection.
 */
export function selectFilteredGraph(
  graph: KnowledgeGraph,
  filters: GraphFilters,
): FilteredGraphView {
  const allowedTypes = new Set(filters.activeEntityTypes);
  const query = filters.searchQuery.trim().toLowerCase();

  const matchingSearchIds = new Set<string>();
  const nodes = graph.nodes.filter((node) => {
    if (!allowedTypes.has(node.type)) return false;
    if (filters.focusedClusterId && node.clusterId !== filters.focusedClusterId) {
      return false;
    }
    if (query) {
      const hitLabel = node.label.toLowerCase().includes(query);
      const hitAlias = node.aliases.some((a) => a.toLowerCase().includes(query));
      const hitType = node.type.toLowerCase().includes(query);
      if (hitLabel || hitAlias || hitType) {
        matchingSearchIds.add(node.id);
      }
    }
    return true;
  });

  const nodeIdSet = new Set(nodes.map((n) => n.id));

  const edges = graph.edges.filter((edge) => {
    if (!nodeIdSet.has(edge.source) || !nodeIdSet.has(edge.target)) return false;
    if (!filters.showCooccurrence && edge.category === 'cooccurrence') return false;
    if (edge.confidence < filters.minConfidence) return false;
    return true;
  });

  return { nodes, edges, nodeIdSet, matchingSearchIds };
}

export function getNodeById(
  graph: KnowledgeGraph,
  nodeId: string | null,
): GraphNode | undefined {
  if (!nodeId) return undefined;
  return graph.nodes.find((n) => n.id === nodeId);
}

export function getEdgeById(
  graph: KnowledgeGraph,
  edgeId: string | null,
): GraphEdge | undefined {
  if (!edgeId) return undefined;
  return graph.edges.find((e) => e.id === edgeId);
}

export function getConnectedEdges(
  graph: KnowledgeGraph,
  nodeId: string,
): GraphEdge[] {
  return graph.edges.filter((e) => e.source === nodeId || e.target === nodeId);
}

export function getNeighborNodeIds(
  graph: KnowledgeGraph,
  nodeId: string,
): Set<string> {
  const neighbors = new Set<string>();
  for (const edge of graph.edges) {
    if (edge.source === nodeId) neighbors.add(edge.target);
    else if (edge.target === nodeId) neighbors.add(edge.source);
  }
  return neighbors;
}
