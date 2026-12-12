import type { GraphEdge, GraphNode, KnowledgeGraph } from '../../types/graph';
import { getClusterColor, getEntityColor } from '../../theme/graphPalette';

export interface GalaxyNode3D {
  id: string;
  index: number;
  node: GraphNode;
  position: [number, number, number];
  radius: number;
  color: string;
  clusterColor: string;
  isHub: boolean;
}

export interface GalaxyCluster3D {
  id: string;
  label: string;
  center: [number, number, number];
  radius: number;
  color: string;
  nodeIds: string[];
}

export interface GalaxyEdge3D {
  id: string;
  edge: GraphEdge;
  sourcePos: [number, number, number];
  targetPos: [number, number, number];
  targetRadius: number;
}

export interface GalaxyLayoutResult {
  nodes: GalaxyNode3D[];
  nodeById: Map<string, GalaxyNode3D>;
  edges: GalaxyEdge3D[];
  clusters: GalaxyCluster3D[];
  clusterById: Map<string, GalaxyCluster3D>;
  boundingRadius: number;
}

/**
 * Metric-driven 3D node radius derived from PageRank, degree, and salience.
 */
export function computeGalaxyNodeRadius(node: GraphNode): number {
  const raw =
    0.42 +
    node.metrics.pageRank * 2.4 +
    Math.sqrt(Math.max(0, node.metrics.degree)) * 0.11 +
    node.salience * 0.18;
  return Math.max(0.38, Math.min(1.25, raw));
}

/**
 * Deterministic 3D constellation layout:
 * - Clusters are distributed on a balanced 3D orbital shell with gentle elevation.
 * - Member nodes inside each cluster follow a Fibonacci/golden-angle 3D spiral
 *   with the highest-PageRank hub anchored near the constellation core.
 * - Zero randomness: identical graphs always produce identical 3D coordinates.
 */
export function computeGalaxyLayout(
  graph: KnowledgeGraph,
  visibleNodes: GraphNode[],
  visibleEdges: GraphEdge[],
): GalaxyLayoutResult {
  const nodes: GalaxyNode3D[] = [];
  const nodeById = new Map<string, GalaxyNode3D>();
  const clusters: GalaxyCluster3D[] = [];
  const clusterById = new Map<string, GalaxyCluster3D>();
  const edges: GalaxyEdge3D[] = [];

  if (visibleNodes.length === 0) {
    return {
      nodes,
      nodeById,
      edges,
      clusters,
      clusterById,
      boundingRadius: 16,
    };
  }

  const hubIds = new Set(
    graph.analytics.topHubs.slice(0, 6).map((h) => h.nodeId),
  );

  // Group visible nodes by their canonical clusterId
  const membersByCluster = new Map<string, GraphNode[]>();
  for (const node of visibleNodes) {
    const list = membersByCluster.get(node.clusterId);
    if (list) list.push(node);
    else membersByCluster.set(node.clusterId, [node]);
  }

  const clusterMetaById = new Map(graph.clusters.map((c) => [c.id, c]));
  const clusterIds = Array.from(membersByCluster.keys()).sort();
  const clusterCount = clusterIds.length;

  // Orbital radius scales gracefully with cluster count
  const galaxyOrbit =
    clusterCount <= 1 ? 0 : Math.min(24, 10 + clusterCount * 2.1);

  let maxExtent = 10;

  clusterIds.forEach((cid, cIdx) => {
    const members = membersByCluster.get(cid) ?? [];
    // Sort members deterministically: hub/highest PageRank first
    members.sort(
      (a, b) =>
        b.metrics.pageRank - a.metrics.pageRank ||
        b.metrics.degree - a.metrics.degree ||
        a.id.localeCompare(b.id),
    );

    const theta = (cIdx / Math.max(1, clusterCount)) * Math.PI * 2;
    // Gentle sinusoidal vertical relief so constellations occupy real 3D depth
    const elevation =
      clusterCount <= 1 ? 0 : Math.sin(cIdx * 1.9 + 0.5) * (galaxyOrbit * 0.32);
    const horizontalR =
      clusterCount <= 1
        ? 0
        : Math.sqrt(Math.max(1, galaxyOrbit * galaxyOrbit - elevation * elevation * 0.4));

    const cx = Math.cos(theta) * horizontalR;
    const cy = elevation;
    const cz = Math.sin(theta) * horizontalR;

    const localSpread = Math.min(7.5, Math.max(2.8, 2.0 + Math.sqrt(members.length) * 1.9));
    const clusterColor = getClusterColor(cid);

    let clusterMaxR = 2.4;

    members.forEach((node, mIdx) => {
      let x = cx;
      let y = cy;
      let z = cz;

      if (mIdx > 0) {
        // 3D Fibonacci spherical shell distribution around cluster hub
        const t = mIdx / Math.max(1, members.length);
        const golden = mIdx * 2.399963229728653 + cIdx * 0.7;
        const phi = Math.acos(1 - 1.65 * Math.min(0.95, t));
        const dist = 1.9 + Math.pow(t, 0.62) * localSpread;

        x = cx + Math.sin(phi) * Math.cos(golden) * dist;
        y = cy + Math.cos(phi) * dist * 0.78;
        z = cz + Math.sin(phi) * Math.sin(golden) * dist;
      }

      const radius = computeGalaxyNodeRadius(node);
      const localDist = Math.hypot(x - cx, y - cy, z - cz) + radius + 1.0;
      if (localDist > clusterMaxR) clusterMaxR = localDist;

      const worldDist = Math.hypot(x, y, z) + radius;
      if (worldDist > maxExtent) maxExtent = worldDist;

      const gNode: GalaxyNode3D = {
        id: node.id,
        index: nodes.length,
        node,
        position: [x, y, z],
        radius,
        color: getEntityColor(node.type),
        clusterColor,
        isHub: hubIds.has(node.id) || mIdx === 0,
      };
      nodes.push(gNode);
      nodeById.set(node.id, gNode);
    });

    const meta = clusterMetaById.get(cid);
    const clusterObj: GalaxyCluster3D = {
      id: cid,
      label: meta?.label ?? cid,
      center: [cx, cy, cz],
      radius: clusterMaxR,
      color: clusterColor,
      nodeIds: members.map((m) => m.id),
    };
    clusters.push(clusterObj);
    clusterById.set(cid, clusterObj);
  });

  for (const edge of visibleEdges) {
    const s = nodeById.get(edge.source);
    const t = nodeById.get(edge.target);
    if (!s || !t || s.id === t.id) continue;
    edges.push({
      id: edge.id,
      edge,
      sourcePos: s.position,
      targetPos: t.position,
      targetRadius: t.radius,
    });
  }

  return {
    nodes,
    nodeById,
    edges,
    clusters,
    clusterById,
    boundingRadius: Math.max(12, maxExtent),
  };
}
