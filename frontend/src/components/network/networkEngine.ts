import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  type Force,
  type Simulation,
  type SimulationLinkDatum,
  type SimulationNodeDatum,
} from 'd3-force';
import { quadtree, type Quadtree } from 'd3-quadtree';
import type { GraphEdge, GraphNode, KnowledgeGraph } from '../../types/graph';
import { getClusterColor, getEntityColor } from '../../theme/graphPalette';

export interface SimNode extends SimulationNodeDatum {
  id: string;
  node: GraphNode;
  radius: number;
  color: string;
  clusterColor: string;
  clusterCenterX: number;
  clusterCenterY: number;
  x: number;
  y: number;
}

export interface SimLink extends SimulationLinkDatum<SimNode> {
  id: string;
  edge: GraphEdge;
  source: SimNode;
  target: SimNode;
}

/**
 * Compute metric-driven node radius from NetworkX PageRank, degree, and salience.
 */
export function computeNodeRadius(node: GraphNode): number {
  const raw =
    7.5 +
    node.metrics.pageRank * 46 +
    Math.sqrt(Math.max(0, node.metrics.degree)) * 1.85 +
    node.salience * 2.8;
  return Math.max(7, Math.min(22, raw));
}

/**
 * Custom lightweight cluster-gravity force that gently pulls nodes toward their
 * assigned NetworkX modularity community centroid.
 */
function createClusterForce(strength: number): Force<SimNode, undefined> {
  let nodes: SimNode[] = [];

  function force(alpha: number) {
    const k = strength * alpha;
    for (let i = 0; i < nodes.length; i++) {
      const n = nodes[i];
      n.vx = (n.vx ?? 0) + (n.clusterCenterX - n.x) * k;
      n.vy = (n.vy ?? 0) + (n.clusterCenterY - n.y) * k;
    }
  }

  force.initialize = (initNodes: SimNode[]) => {
    nodes = initNodes;
  };

  return force;
}

/**
 * Build deterministic cluster-seeded simulation nodes, links, and D3 force simulation.
 */
export function createNetworkSimulation(
  graph: KnowledgeGraph,
  visibleNodes: GraphNode[],
  visibleEdges: GraphEdge[],
  width: number,
  height: number,
  options: { reducedMotion: boolean; lowQuality: boolean },
): {
  simNodes: SimNode[];
  simLinks: SimLink[];
  simulation: Simulation<SimNode, SimLink>;
} {
  const cx = width / 2;
  const cy = height / 2;

  const clusterIds = Array.from(new Set(visibleNodes.map((n) => n.clusterId))).sort();
  const clusterCenters = new Map<string, { x: number; y: number }>();
  const orbitR =
    clusterIds.length <= 1 ? 0 : Math.min(width, height) * 0.27;

  clusterIds.forEach((cid, idx) => {
    const angle = (idx / Math.max(1, clusterIds.length)) * Math.PI * 2 - Math.PI / 2;
    clusterCenters.set(cid, {
      x: cx + Math.cos(angle) * orbitR,
      y: cy + Math.sin(angle) * orbitR,
    });
  });

  // Deterministic initial placement inside each cluster sector
  const clusterCursor = new Map<string, number>();
  const simNodes: SimNode[] = visibleNodes.map((node) => {
    const center = clusterCenters.get(node.clusterId) ?? { x: cx, y: cy };
    const localIdx = clusterCursor.get(node.clusterId) ?? 0;
    clusterCursor.set(node.clusterId, localIdx + 1);

    const golden = localIdx * 2.399963229728653;
    const spread = localIdx === 0 ? 0 : 18 + Math.sqrt(localIdx) * 24;

    return {
      id: node.id,
      node,
      radius: computeNodeRadius(node),
      color: getEntityColor(node.type),
      clusterColor: getClusterColor(node.clusterId),
      clusterCenterX: center.x,
      clusterCenterY: center.y,
      x: center.x + Math.cos(golden) * spread,
      y: center.y + Math.sin(golden) * spread,
    };
  });

  const nodeById = new Map<string, SimNode>(simNodes.map((n) => [n.id, n]));
  const simLinks: SimLink[] = [];
  for (const edge of visibleEdges) {
    const s = nodeById.get(edge.source);
    const t = nodeById.get(edge.target);
    if (!s || !t || s.id === t.id) continue;
    simLinks.push({
      id: edge.id,
      edge,
      source: s,
      target: t,
    });
  }

  const isLarge = simNodes.length > 60;
  const chargeStrength = isLarge ? -160 : -240;

  const simulation = forceSimulation<SimNode, SimLink>(simNodes)
    .force(
      'link',
      forceLink<SimNode, SimLink>(simLinks)
        .id((d) => d.id)
        .distance((l) => (l.edge.category === 'direct' ? 86 : 118))
        .strength((l) => (l.edge.category === 'direct' ? 0.42 : 0.16)),
    )
    .force('charge', forceManyBody<SimNode>().strength(chargeStrength).distanceMax(380))
    .force('collide', forceCollide<SimNode>((d) => d.radius + 11).iterations(2))
    .force('cluster', createClusterForce(clusterIds.length > 1 ? 0.085 : 0.03))
    .force('center', forceCenter(cx, cy).strength(0.05))
    .alphaDecay(options.lowQuality || isLarge ? 0.045 : 0.028)
    .velocityDecay(0.42);

  // For reduced-motion, pre-settle synchronously so nodes appear cleanly without kinetic bounce
  if (options.reducedMotion) {
    simulation.stop();
    const ticks = Math.min(180, Math.max(80, simNodes.length * 3));
    for (let i = 0; i < ticks; i++) {
      simulation.tick();
    }
  } else {
    // Run a brief warm-start so the first painted frame already shows recognizable cluster structure
    for (let i = 0; i < 24; i++) {
      simulation.tick();
    }
  }

  // Keep graph reference unused-free while documenting canonical source
  void graph.id;

  return { simNodes, simLinks, simulation };
}

/**
 * Build a fresh d3-quadtree for fast O(log n) node hit-testing.
 */
export function buildNodeQuadtree(simNodes: SimNode[]): Quadtree<SimNode> {
  return quadtree<SimNode>()
    .x((d) => d.x)
    .y((d) => d.y)
    .addAll(simNodes);
}

/**
 * Find the closest node under world coordinates (wx, wy) using d3-quadtree.
 */
export function findNodeAtPoint(
  tree: Quadtree<SimNode>,
  wx: number,
  wy: number,
  searchRadius = 28,
): SimNode | null {
  const candidate = tree.find(wx, wy, searchRadius);
  if (!candidate) return null;
  const dx = candidate.x - wx;
  const dy = candidate.y - wy;
  const hitR = candidate.radius + 5;
  return dx * dx + dy * dy <= hitR * hitR ? candidate : null;
}

/**
 * Find the closest visible edge within a world-space distance threshold.
 */
export function findEdgeAtPoint(
  simLinks: SimLink[],
  wx: number,
  wy: number,
  maxDistance = 7,
): SimLink | null {
  const maxDistSq = maxDistance * maxDistance;
  let best: SimLink | null = null;
  let bestDistSq = maxDistSq;

  for (let i = 0; i < simLinks.length; i++) {
    const link = simLinks[i];
    const x1 = link.source.x;
    const y1 = link.source.y;
    const x2 = link.target.x;
    const y2 = link.target.y;
    const vx = x2 - x1;
    const vy = y2 - y1;
    const lenSq = vx * vx + vy * vy;
    if (lenSq < 1) continue;

    const t = Math.max(0.08, Math.min(0.92, ((wx - x1) * vx + (wy - y1) * vy) / lenSq));
    const px = x1 + t * vx;
    const py = y1 + t * vy;
    const dx = wx - px;
    const dy = wy - py;
    const distSq = dx * dx + dy * dy;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      best = link;
    }
  }

  return best;
}

/**
 * Offscreen radial-glow sprite cache — avoids expensive per-frame Canvas shadowBlur.
 */
export class GlowSpriteCache {
  private cache = new Map<string, HTMLCanvasElement>();

  getSprite(hexColor: string): HTMLCanvasElement {
    const existing = this.cache.get(hexColor);
    if (existing) return existing;

    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const half = size / 2;
      const grad = ctx.createRadialGradient(half, half, 4, half, half, half);
      grad.addColorStop(0, `${hexColor}66`);
      grad.addColorStop(0.45, `${hexColor}22`);
      grad.addColorStop(1, `${hexColor}00`);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    this.cache.set(hexColor, canvas);
    return canvas;
  }

  clear(): void {
    this.cache.clear();
  }
}
