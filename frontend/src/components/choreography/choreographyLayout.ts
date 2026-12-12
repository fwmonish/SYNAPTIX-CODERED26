import type { EntityType, GraphCluster, GraphNode, KnowledgeGraph } from '../../types/graph';
import { getClusterColor, getEntityColor } from '../../theme/graphPalette';

export interface TextHighlightSegment {
  text: string;
  entityId?: string;
  entityType?: EntityType;
  label?: string;
}

export interface SpatialNodePoint {
  id: string;
  label: string;
  type: EntityType;
  clusterId: string;
  x: number;
  y: number;
  radius: number;
  color: string;
  isHub: boolean;
}

export interface SpatialClusterHalo {
  id: string;
  label: string;
  cx: number;
  cy: number;
  r: number;
  color: string;
  size: number;
}

/**
 * Build non-overlapping highlighted text segments strictly from real entity mentions
 * in sources[0].text using exact startChar/endChar offsets.
 */
export function buildHighlightedSegments(
  graph: KnowledgeGraph,
  maxChars = 1600,
): TextHighlightSegment[] {
  const source = graph.sources[0];
  if (!source || !source.text) return [];

  const text = source.text.slice(0, maxChars);
  const spans: Array<{
    start: number;
    end: number;
    entityId: string;
    entityType: EntityType;
    label: string;
  }> = [];

  for (const node of graph.nodes) {
    for (const mention of node.mentions) {
      if (mention.sourceId !== source.id) continue;
      if (mention.startChar < 0 || mention.endChar <= mention.startChar) continue;
      if (mention.startChar >= text.length) continue;
      spans.push({
        start: mention.startChar,
        end: Math.min(mention.endChar, text.length),
        entityId: node.id,
        entityType: node.type,
        label: node.label,
      });
    }
  }

  spans.sort((a, b) => a.start - b.start || b.end - a.end);

  const segments: TextHighlightSegment[] = [];
  let cursor = 0;

  for (const span of spans) {
    if (span.start < cursor) continue; // skip overlapping mentions cleanly
    if (span.start > cursor) {
      segments.push({ text: text.slice(cursor, span.start) });
    }
    segments.push({
      text: text.slice(span.start, span.end),
      entityId: span.entityId,
      entityType: span.entityType,
      label: span.label,
    });
    cursor = span.end;
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor) });
  }

  if (source.text.length > maxChars) {
    segments.push({ text: '…' });
  }

  return segments;
}

/**
 * Compute deterministic 2D constellation positions strictly from actual graph nodes
 * and NetworkX modularity clusters for Stage 5 (Universe Construction) & Stage 6 (Reveal).
 */
export function computeConstellationLayout(
  graph: KnowledgeGraph,
  width = 880,
  height = 420,
): {
  points: Map<string, SpatialNodePoint>;
  halos: SpatialClusterHalo[];
} {
  const cx = width / 2;
  const cy = height / 2;
  const points = new Map<string, SpatialNodePoint>();
  const halos: SpatialClusterHalo[] = [];

  if (graph.nodes.length === 0) {
    return { points, halos };
  }

  const nodeById = new Map<string, GraphNode>(graph.nodes.map((n) => [n.id, n]));
  const hubIds = new Set(graph.analytics.topHubs.slice(0, 5).map((h) => h.nodeId));
  const clusters: GraphCluster[] =
    graph.clusters.length > 0
      ? graph.clusters
      : [
          {
            id: 'cluster_0',
            label: 'Primary Cluster',
            nodeIds: graph.nodes.map((n) => n.id),
            size: graph.nodes.length,
          },
        ];

  const clusterCount = clusters.length;
  const orbitRx = clusterCount === 1 ? 0 : Math.min(width * 0.32, 275);
  const orbitRy = clusterCount === 1 ? 0 : Math.min(height * 0.29, 128);

  clusters.forEach((cluster, cIdx) => {
    const angle = (cIdx / Math.max(1, clusterCount)) * Math.PI * 2 - Math.PI / 2;
    const ccx = cx + Math.cos(angle) * orbitRx;
    const ccy = cy + Math.sin(angle) * orbitRy;

    const members = cluster.nodeIds
      .map((id) => nodeById.get(id))
      .filter((n): n is GraphNode => Boolean(n));

    const localSpread = Math.min(92, Math.max(36, 22 + members.length * 9));

    halos.push({
      id: cluster.id,
      label: cluster.label,
      cx: ccx,
      cy: ccy,
      r: members.length <= 1 ? 26 : localSpread + 24,
      color: getClusterColor(cluster.id),
      size: members.length,
    });

    members.forEach((node, idx) => {
      let x = ccx;
      let y = ccy;

      if (idx > 0) {
        // Golden-angle phyllotaxis spiral inside the cluster sector for zero overlap
        const goldenAngle = idx * 2.399963229728653;
        const frac = Math.sqrt(idx / Math.max(1, members.length));
        const dist = 22 + frac * (localSpread - 12);
        x = ccx + Math.cos(goldenAngle + cIdx) * dist;
        y = ccy + Math.sin(goldenAngle + cIdx) * dist * 0.82;
      }

      const radius = Math.max(
        5,
        Math.min(13, 5 + node.metrics.pageRank * 26 + node.salience * 3),
      );

      points.set(node.id, {
        id: node.id,
        label: node.label,
        type: node.type,
        clusterId: cluster.id,
        x,
        y,
        radius,
        color: getEntityColor(node.type),
        isHub: hubIds.has(node.id) || idx === 0,
      });
    });
  });

  return { points, halos };
}
