import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { select } from 'd3-selection';
import {
  zoom,
  zoomIdentity,
  type ZoomBehavior,
  type ZoomTransform,
} from 'd3-zoom';
import type { Simulation } from 'd3-force';
import type { Quadtree } from 'd3-quadtree';
import { useGraphStore } from '../../store/useGraphStore';
import { selectFilteredGraph } from '../../utils/graphSelectors';
import {
  buildNodeQuadtree,
  createNetworkSimulation,
  findEdgeAtPoint,
  findNodeAtPoint,
  GlowSpriteCache,
  type SimLink,
  type SimNode,
} from './networkEngine';

export interface NetworkCanvasHandle {
  zoomIn: () => void;
  zoomOut: () => void;
  zoomToFit: () => void;
  resetLayout: () => void;
  focusNode: (nodeId: string) => void;
}

interface HoverTooltipState {
  node: SimNode;
  x: number;
  y: number;
}

export const NetworkCanvas = forwardRef<NetworkCanvasHandle>(
  function NetworkCanvas(_props, ref) {
    const graph = useGraphStore((s) => s.graph);
    const filters = useGraphStore((s) => s.filters);
    const reducedMotion = useGraphStore((s) => s.reducedMotion);
    const lowQuality = useGraphStore((s) => s.lowQuality);
    const selectNode = useGraphStore((s) => s.selectNode);
    const selectEdge = useGraphStore((s) => s.selectEdge);
    const clearSelection = useGraphStore((s) => s.clearSelection);
    const setHoveredNode = useGraphStore((s) => s.setHoveredNode);

    const containerRef = useRef<HTMLDivElement | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    const [dimensions, setDimensions] = useState({ width: 960, height: 640 });
    const [tooltip, setTooltip] = useState<HoverTooltipState | null>(null);
    const [layoutNonce, setLayoutNonce] = useState(0);

    // Non-React mutable refs for 60 FPS rendering without React rerenders
    const simNodesRef = useRef<SimNode[]>([]);
    const simLinksRef = useRef<SimLink[]>([]);
    const simRef = useRef<Simulation<SimNode, SimLink> | null>(null);
    const quadtreeRef = useRef<Quadtree<SimNode> | null>(null);
    const transformRef = useRef<ZoomTransform>(zoomIdentity);
    const zoomBehaviorRef = useRef<ZoomBehavior<HTMLCanvasElement, unknown> | null>(
      null,
    );
    const spriteCacheRef = useRef<GlowSpriteCache | null>(null);
    const draggingNodeRef = useRef<SimNode | null>(null);
    const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
    const didDragRef = useRef(false);
    const lastHoverIdRef = useRef<string | null>(null);

    const filtered = useMemo(
      () => selectFilteredGraph(graph, filters),
      [graph, filters],
    );
    const filteredRef = useRef(filtered);
    filteredRef.current = filtered;

    // Track container size cleanly via ResizeObserver
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const updateSize = () => {
        const rect = container.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          setDimensions({
            width: Math.round(rect.width),
            height: Math.round(rect.height),
          });
        }
      };

      updateSize();
      const observer = new ResizeObserver(updateSize);
      observer.observe(container);
      return () => observer.disconnect();
    }, []);

    // Helper: fit a set of SimNodes cleanly into the viewport
    const fitNodesInView = useCallback(
      (targetNodes: SimNode[], padding = 72) => {
        const canvas = canvasRef.current;
        const zb = zoomBehaviorRef.current;
        if (!canvas || !zb || targetNodes.length === 0) return;

        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;

        for (const n of targetNodes) {
          minX = Math.min(minX, n.x - n.radius);
          maxX = Math.max(maxX, n.x + n.radius);
          minY = Math.min(minY, n.y - n.radius);
          maxY = Math.max(maxY, n.y + n.radius);
        }

        const bw = Math.max(80, maxX - minX);
        const bh = Math.max(80, maxY - minY);
        const { width, height } = dimensions;
        const scale = Math.max(
          0.28,
          Math.min(2.2, Math.min((width - padding * 2) / bw, (height - padding * 2) / bh)),
        );
        const tx = width / 2 - ((minX + maxX) / 2) * scale;
        const ty = height / 2 - ((minY + maxY) / 2) * scale;
        const nextTransform = zoomIdentity.translate(tx, ty).scale(scale);

        select(canvas).call(zb.transform, nextTransform);
      },
      [dimensions],
    );

    const focusNodeNeighborhood = useCallback(
      (nodeId: string) => {
        const nodes = simNodesRef.current;
        const links = simLinksRef.current;
        const neighborIds = new Set<string>([nodeId]);
        for (const l of links) {
          if (l.source.id === nodeId) neighborIds.add(l.target.id);
          else if (l.target.id === nodeId) neighborIds.add(l.source.id);
        }
        const subset = nodes.filter((n) => neighborIds.has(n.id));
        if (subset.length > 0) {
          fitNodesInView(subset, 110);
        }
      },
      [fitNodesInView],
    );

    // Expose imperative controls for HUD and keyboard shortcuts
    useImperativeHandle(
      ref,
      () => ({
        zoomIn: () => {
          const canvas = canvasRef.current;
          const zb = zoomBehaviorRef.current;
          if (canvas && zb) {
            select(canvas).call(zb.scaleBy, 1.28);
          }
        },
        zoomOut: () => {
          const canvas = canvasRef.current;
          const zb = zoomBehaviorRef.current;
          if (canvas && zb) {
            select(canvas).call(zb.scaleBy, 0.78);
          }
        },
        zoomToFit: () => fitNodesInView(simNodesRef.current),
        resetLayout: () => {
          setLayoutNonce((n) => n + 1);
        },
        focusNode: (nodeId: string) => {
          selectNode(nodeId, true);
          focusNodeNeighborhood(nodeId);
        },
      }),
      [fitNodesInView, focusNodeNeighborhood, selectNode],
    );

    // Initialize D3 simulation when canonical graph, filtered topology, or reset changes
    const topologyKey = useMemo(() => {
      const nodeKey = filtered.nodes.map((n) => n.id).join(',');
      const edgeKey = filtered.edges.map((e) => e.id).join(',');
      return `${graph.id}|${nodeKey}|${edgeKey}|${layoutNonce}`;
    }, [graph.id, filtered.nodes, filtered.edges, layoutNonce]);

    useEffect(() => {
      const { simNodes, simLinks, simulation } = createNetworkSimulation(
        graph,
        filtered.nodes,
        filtered.edges,
        dimensions.width,
        dimensions.height,
        { reducedMotion, lowQuality },
      );

      simNodesRef.current = simNodes;
      simLinksRef.current = simLinks;
      simRef.current = simulation;
      quadtreeRef.current = buildNodeQuadtree(simNodes);

      simulation.on('tick', () => {
        quadtreeRef.current = buildNodeQuadtree(simNodes);
      });

      // Fit initial view cleanly once settled/warm-started
      const fitTimer = window.setTimeout(() => {
        fitNodesInView(simNodes);
      }, 60);

      return () => {
        window.clearTimeout(fitTimer);
        simulation.stop();
        simRef.current = null;
      };
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [topologyKey, reducedMotion, lowQuality]);

    // Configure D3 zoom on the canvas
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const zb = zoom<HTMLCanvasElement, unknown>()
        .scaleExtent([0.22, 4.5])
        .filter((event: Event) => {
          // Allow wheel zoom always; block pan when pointer starts directly on a node (so drag wins)
          if (event.type === 'wheel') return true;
          if (event.type === 'dblclick') return false;
          if (event instanceof MouseEvent || event instanceof PointerEvent) {
            if (event.button !== 0) return false;
            const rect = canvas.getBoundingClientRect();
            const sx = event.clientX - rect.left;
            const sy = event.clientY - rect.top;
            const [wx, wy] = transformRef.current.invert([sx, sy]);
            const tree = quadtreeRef.current;
            if (tree && findNodeAtPoint(tree, wx, wy)) {
              return false;
            }
          }
          return true;
        })
        .on('zoom', (event: { transform: ZoomTransform }) => {
          transformRef.current = event.transform;
        });

      zoomBehaviorRef.current = zb;
      const sel = select(canvas);
      sel.call(zb);

      return () => {
        sel.on('.zoom', null);
        zoomBehaviorRef.current = null;
      };
    }, []);

    // Pointer interactions: hover, drag node, click node/edge/empty space, double-click neighborhood focus
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      const screenToWorld = (clientX: number, clientY: number) => {
        const rect = canvas.getBoundingClientRect();
        const sx = clientX - rect.left;
        const sy = clientY - rect.top;
        const [wx, wy] = transformRef.current.invert([sx, sy]);
        return { sx, sy, wx, wy };
      };

      const onPointerDown = (e: PointerEvent) => {
        if (e.button !== 0) return;
        const { sx, sy, wx, wy } = screenToWorld(e.clientX, e.clientY);
        pointerDownPosRef.current = { x: sx, y: sy };
        didDragRef.current = false;

        const tree = quadtreeRef.current;
        const hitNode = tree ? findNodeAtPoint(tree, wx, wy) : null;
        if (hitNode) {
          draggingNodeRef.current = hitNode;
          hitNode.fx = hitNode.x;
          hitNode.fy = hitNode.y;
          canvas.setPointerCapture(e.pointerId);
          canvas.style.cursor = 'grabbing';
          if (!useGraphStore.getState().reducedMotion) {
            simRef.current?.alphaTarget(0.22).restart();
          }
        }
      };

      const onPointerMove = (e: PointerEvent) => {
        const { sx, sy, wx, wy } = screenToWorld(e.clientX, e.clientY);

        if (draggingNodeRef.current) {
          const down = pointerDownPosRef.current;
          if (down && Math.hypot(sx - down.x, sy - down.y) > 4) {
            didDragRef.current = true;
          }
          const node = draggingNodeRef.current;
          node.fx = wx;
          node.fy = wy;
          node.x = wx;
          node.y = wy;
          quadtreeRef.current = buildNodeQuadtree(simNodesRef.current);
          return;
        }

        const tree = quadtreeRef.current;
        const hitNode = tree ? findNodeAtPoint(tree, wx, wy) : null;
        const hitId = hitNode?.id ?? null;

        canvas.style.cursor = hitNode ? 'pointer' : 'grab';

        if (hitId !== lastHoverIdRef.current) {
          lastHoverIdRef.current = hitId;
          setHoveredNode(hitId);
          if (hitNode) {
            setTooltip({ node: hitNode, x: sx, y: sy });
          } else {
            setTooltip(null);
          }
        } else if (hitNode) {
          setTooltip((prev) => (prev ? { ...prev, x: sx, y: sy } : null));
        }
      };

      const onPointerUp = (e: PointerEvent) => {
        const { sx, sy, wx, wy } = screenToWorld(e.clientX, e.clientY);
        const down = pointerDownPosRef.current;
        const moved = down ? Math.hypot(sx - down.x, sy - down.y) : 0;

        if (draggingNodeRef.current) {
          const dragged = draggingNodeRef.current;
          dragged.fx = null;
          dragged.fy = null;
          draggingNodeRef.current = null;
          if (canvas.hasPointerCapture(e.pointerId)) {
            canvas.releasePointerCapture(e.pointerId);
          }
          canvas.style.cursor = 'pointer';
          if (!useGraphStore.getState().reducedMotion) {
            simRef.current?.alphaTarget(0);
          }

          if (!didDragRef.current && moved <= 5) {
            selectNode(dragged.id, true);
          }
          pointerDownPosRef.current = null;
          return;
        }

        // Click without drag on empty space or edge
        if (moved <= 5) {
          const hitEdge = findEdgeAtPoint(
            simLinksRef.current,
            wx,
            wy,
            8 / Math.max(0.5, transformRef.current.k),
          );
          if (hitEdge) {
            selectEdge(hitEdge.id, true);
          } else {
            clearSelection();
          }
        }

        pointerDownPosRef.current = null;
      };

      const onDoubleClick = (e: MouseEvent) => {
        const { wx, wy } = screenToWorld(e.clientX, e.clientY);
        const tree = quadtreeRef.current;
        const hitNode = tree ? findNodeAtPoint(tree, wx, wy) : null;
        if (hitNode) {
          selectNode(hitNode.id, true);
          focusNodeNeighborhood(hitNode.id);
        }
      };

      const onPointerLeave = () => {
        if (!draggingNodeRef.current) {
          lastHoverIdRef.current = null;
          setHoveredNode(null);
          setTooltip(null);
        }
      };

      canvas.addEventListener('pointerdown', onPointerDown);
      canvas.addEventListener('pointermove', onPointerMove);
      canvas.addEventListener('pointerup', onPointerUp);
      canvas.addEventListener('dblclick', onDoubleClick);
      canvas.addEventListener('pointerleave', onPointerLeave);

      return () => {
        canvas.removeEventListener('pointerdown', onPointerDown);
        canvas.removeEventListener('pointermove', onPointerMove);
        canvas.removeEventListener('pointerup', onPointerUp);
        canvas.removeEventListener('dblclick', onDoubleClick);
        canvas.removeEventListener('pointerleave', onPointerLeave);
      };
    }, [clearSelection, focusNodeNeighborhood, selectEdge, selectNode, setHoveredNode]);

    // Keyboard shortcuts for accessibility (F fit, R reset, +/- zoom, Esc clear)
    useEffect(() => {
      const onKeyDown = (e: KeyboardEvent) => {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

        if (e.key === 'Escape') {
          clearSelection();
        } else if (e.key === 'f' || e.key === 'F') {
          fitNodesInView(simNodesRef.current);
        } else if (e.key === 'r' || e.key === 'R') {
          setLayoutNonce((n) => n + 1);
        } else if (e.key === '+' || e.key === '=') {
          const canvas = canvasRef.current;
          const zb = zoomBehaviorRef.current;
          if (canvas && zb) select(canvas).call(zb.scaleBy, 1.25);
        } else if (e.key === '-') {
          const canvas = canvasRef.current;
          const zb = zoomBehaviorRef.current;
          if (canvas && zb) select(canvas).call(zb.scaleBy, 0.8);
        }
      };

      window.addEventListener('keydown', onKeyDown);
      return () => window.removeEventListener('keydown', onKeyDown);
    }, [clearSelection, fitNodesInView]);

    // Single managed requestAnimationFrame render loop
    useEffect(() => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const sprites = new GlowSpriteCache();
      spriteCacheRef.current = sprites;

      let rafId = 0;

      const render = (timeMs: number) => {
        const state = useGraphStore.getState();
        const isLowQ = state.lowQuality;
        const isReduced = state.reducedMotion;
        const dpr = Math.min(window.devicePixelRatio || 1, isLowQ ? 1.25 : 2);
        const { width, height } = dimensions;

        const targetW = Math.floor(width * dpr);
        const targetH = Math.floor(height * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }

        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);

        const nodes = simNodesRef.current;
        const links = simLinksRef.current;
        if (nodes.length === 0) {
          rafId = window.requestAnimationFrame(render);
          return;
        }

        const t = transformRef.current;
        ctx.save();
        ctx.translate(t.x, t.y);
        ctx.scale(t.k, t.k);

        const selectedNodeId = state.selectedNodeId;
        const selectedEdgeId = state.selectedEdgeId;
        const hoveredNodeId = state.hoveredNodeId;
        const activeFocusId = selectedNodeId ?? hoveredNodeId;
        const searchMatches = filteredRef.current.matchingSearchIds;
        const hasSearch = state.filters.searchQuery.trim().length > 0;
        const activePathEdgeSet =
          state.activePath?.found && state.activePath.edgeIds.length > 0
            ? new Set(state.activePath.edgeIds)
            : null;
        const activePathNodeSet =
          state.activePath?.found && state.activePath.nodeIds.length > 0
            ? new Set(state.activePath.nodeIds)
            : null;

        // Compute neighbor set for active selection/hover (O(E) once per frame)
        const neighborSet = new Set<string>();
        if (activeFocusId) {
          neighborSet.add(activeFocusId);
          for (let i = 0; i < links.length; i++) {
            const l = links[i];
            if (l.source.id === activeFocusId) neighborSet.add(l.target.id);
            else if (l.target.id === activeFocusId) neighborSet.add(l.source.id);
          }
        } else if (selectedEdgeId) {
          const activeEdge = links.find((l) => l.id === selectedEdgeId);
          if (activeEdge) {
            neighborSet.add(activeEdge.source.id);
            neighborSet.add(activeEdge.target.id);
          }
        }

        const hasFocusDimming =
          Boolean(selectedNodeId || selectedEdgeId) ||
          (hasSearch && searchMatches.size > 0);

        // 1. Subtle Cluster Halos (skipped in low-quality mode)
        if (!isLowQ && nodes.length <= 120) {
          const clusterBounds = new Map<
            string,
            { sumX: number; sumY: number; count: number; color: string; members: SimNode[] }
          >();
          for (let i = 0; i < nodes.length; i++) {
            const n = nodes[i];
            const entry = clusterBounds.get(n.node.clusterId);
            if (entry) {
              entry.sumX += n.x;
              entry.sumY += n.y;
              entry.count += 1;
              entry.members.push(n);
            } else {
              clusterBounds.set(n.node.clusterId, {
                sumX: n.x,
                sumY: n.y,
                count: 1,
                color: n.clusterColor,
                members: [n],
              });
            }
          }

          clusterBounds.forEach((info) => {
            if (info.count < 2) return;
            const cx = info.sumX / info.count;
            const cy = info.sumY / info.count;
            let maxDist = 26;
            for (const m of info.members) {
              const d = Math.hypot(m.x - cx, m.y - cy) + m.radius + 18;
              if (d > maxDist) maxDist = d;
            }
            ctx.beginPath();
            ctx.arc(cx, cy, maxDist, 0, Math.PI * 2);
            ctx.fillStyle = `${info.color}0a`;
            ctx.fill();
            ctx.strokeStyle = `${info.color}24`;
            ctx.lineWidth = 1 / t.k;
            ctx.stroke();
          });
        }

        // 2. Edges (direct solid with directional arrows vs co-occurrence dashed)
        const pulsePhase = isReduced ? 0.5 : (timeMs % 1800) / 1800;

        for (let i = 0; i < links.length; i++) {
          const link = links[i];
          const s = link.source;
          const target = link.target;
          const isDirect = link.edge.category === 'direct';
          const isSelectedEdge = link.id === selectedEdgeId;
          const isPathEdge = activePathEdgeSet?.has(link.id) ?? false;
          const touchesFocus =
            activeFocusId !== null &&
            (s.id === activeFocusId || target.id === activeFocusId);

          let alpha = isDirect ? 0.58 : 0.25;
          if (hasFocusDimming) {
            if (isSelectedEdge || isPathEdge || touchesFocus) {
              alpha = 0.92;
            } else {
              alpha = 0.08;
            }
          } else if (touchesFocus) {
            alpha = 0.9;
          }

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          if (!isDirect && !isLowQ) {
            ctx.setLineDash([4 / t.k, 5 / t.k]);
          }
          ctx.moveTo(s.x, s.y);
          ctx.lineTo(target.x, target.y);

          if (isPathEdge) {
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 2.6 / t.k;
          } else if (isSelectedEdge) {
            ctx.strokeStyle = '#38bdf8';
            ctx.lineWidth = 2.4 / t.k;
          } else if (isDirect) {
            ctx.strokeStyle = touchesFocus ? '#7dd3fc' : '#60a5fa';
            ctx.lineWidth = (touchesFocus ? 1.8 : 1.25) / t.k;
          } else {
            ctx.strokeStyle = '#64748b';
            ctx.lineWidth = 0.95 / t.k;
          }
          ctx.stroke();

          // Directional arrowhead for direct relationships
          if (link.edge.directed && (!isLowQ || touchesFocus || isSelectedEdge || isPathEdge)) {
            const dx = target.x - s.x;
            const dy = target.y - s.y;
            const dist = Math.hypot(dx, dy);
            if (dist > target.radius + s.radius + 8) {
              const ux = dx / dist;
              const uy = dy / dist;
              const tipX = target.x - ux * (target.radius + 3);
              const tipY = target.y - uy * (target.radius + 3);
              const arrowLen = Math.min(9, 7 / Math.sqrt(t.k));
              const angle = Math.atan2(uy, ux);

              ctx.setLineDash([]);
              ctx.beginPath();
              ctx.moveTo(tipX, tipY);
              ctx.lineTo(
                tipX - arrowLen * Math.cos(angle - Math.PI / 6),
                tipY - arrowLen * Math.sin(angle - Math.PI / 6),
              );
              ctx.lineTo(
                tipX - arrowLen * Math.cos(angle + Math.PI / 6),
                tipY - arrowLen * Math.sin(angle + Math.PI / 6),
              );
              ctx.closePath();
              ctx.fillStyle = isPathEdge
                ? '#fbbf24'
                : isSelectedEdge || touchesFocus
                  ? '#7dd3fc'
                  : '#60a5fa';
              ctx.fill();
            }
          }

          // Animated pulse dot on active path edges
          if (isPathEdge && !isLowQ) {
            const px = s.x + (target.x - s.x) * pulsePhase;
            const py = s.y + (target.y - s.y) * pulsePhase;
            ctx.beginPath();
            ctx.arc(px, py, 3.5 / t.k, 0, Math.PI * 2);
            ctx.fillStyle = '#fef08a';
            ctx.fill();
          }

          ctx.restore();
        }

        // 3. Nodes (with pre-rendered offscreen glow sprites — zero shadowBlur)
        const hubIds = new Set(state.graph.analytics.topHubs.slice(0, 5).map((h) => h.nodeId));

        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          const isSelected = n.id === selectedNodeId;
          const isHovered = n.id === hoveredNodeId;
          const isSearchHit = hasSearch && searchMatches.has(n.id);
          const isNeighbor = neighborSet.has(n.id);
          const isPathNode = activePathNodeSet?.has(n.id) ?? false;

          let alpha = 1;
          if (hasFocusDimming) {
            const highlighted =
              isSelected || isHovered || isNeighbor || isSearchHit || isPathNode;
            alpha = highlighted ? 1 : 0.16;
          }

          ctx.save();
          ctx.globalAlpha = alpha;

          // Subtle offscreen glow halo (skipped in low-quality mode)
          if (!isLowQ && (isSelected || isHovered || isSearchHit || hubIds.has(n.id))) {
            const sprite = sprites.getSprite(n.color);
            const glowSize = n.radius * (isSelected || isHovered ? 4.4 : 3.2);
            ctx.drawImage(
              sprite,
              n.x - glowSize / 2,
              n.y - glowSize / 2,
              glowSize,
              glowSize,
            );
          }

          // Outer selection / search / path ring
          if (isSelected || isHovered || isSearchHit || isPathNode) {
            ctx.beginPath();
            ctx.arc(n.x, n.y, n.radius + 3.5 / Math.sqrt(t.k), 0, Math.PI * 2);
            ctx.strokeStyle = isPathNode
              ? '#fbbf24'
              : isSearchHit
                ? '#34d399'
                : '#edf4ff';
            ctx.lineWidth = (isSelected ? 2.2 : 1.5) / t.k;
            ctx.stroke();
          }

          // Node body
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.radius, 0, Math.PI * 2);
          ctx.fillStyle = n.color;
          ctx.fill();
          ctx.lineWidth = 1.4 / t.k;
          ctx.strokeStyle = '#050811';
          ctx.stroke();

          ctx.restore();
        }

        // 4. Crisp Typography Labels with screen-space collision avoidance
        const showAllLabels = nodes.length <= 26 || t.k >= 1.25;
        const fontSize = Math.max(9.5, Math.min(13, 11.5 / Math.pow(t.k, 0.35)));
        ctx.font = `500 ${fontSize}px Inter, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';

        const labelCandidates: Array<{
          node: SimNode;
          priority: number;
          isEmphasized: boolean;
        }> = [];

        for (let i = 0; i < nodes.length; i++) {
          const n = nodes[i];
          const isSelected = n.id === selectedNodeId;
          const isHovered = n.id === hoveredNodeId;
          const isSearchHit = hasSearch && searchMatches.has(n.id);
          const isNeighbor = neighborSet.has(n.id);
          const isPathNode = activePathNodeSet?.has(n.id) ?? false;
          const isHub = hubIds.has(n.id);

          const shouldShow =
            isSelected ||
            isHovered ||
            isSearchHit ||
            isPathNode ||
            (selectedNodeId && isNeighbor) ||
            isHub ||
            (showAllLabels && !isLowQ);

          if (!shouldShow) continue;

          const dimmed =
            hasFocusDimming &&
            !isSelected &&
            !isHovered &&
            !isNeighbor &&
            !isSearchHit &&
            !isPathNode;
          if (dimmed) continue;

          const priority =
            isSelected || isHovered
              ? 4
              : isPathNode || isSearchHit
                ? 3
                : isNeighbor || isHub
                  ? 2
                  : 1;

          labelCandidates.push({
            node: n,
            priority,
            isEmphasized: isSelected || isHovered,
          });
        }

        labelCandidates.sort(
          (a, b) =>
            b.priority - a.priority ||
            b.node.node.metrics.pageRank - a.node.node.metrics.pageRank,
        );

        const placedBoxes: Array<[number, number, number, number]> = [];
        const padX = 5 / t.k;
        const padY = 2 / t.k;
        const screenPad = 4;

        for (let i = 0; i < labelCandidates.length; i++) {
          const { node: n, priority, isEmphasized } = labelCandidates[i];
          const labelY = n.y + n.radius + 4 / t.k;
          const textWidth = ctx.measureText(n.node.label).width;

          const sx1 = (n.x - textWidth / 2 - padX) * t.k + t.x - screenPad;
          const sy1 = (labelY - padY) * t.k + t.y - screenPad;
          const sx2 = (n.x + textWidth / 2 + padX) * t.k + t.x + screenPad;
          const sy2 = (labelY + fontSize + padY) * t.k + t.y + screenPad;

          // Always render selected/hovered labels; cull overlapping lower-priority labels
          if (priority < 4) {
            let collides = false;
            for (let j = 0; j < placedBoxes.length; j++) {
              const [bx1, by1, bx2, by2] = placedBoxes[j];
              if (sx1 < bx2 && sx2 > bx1 && sy1 < by2 && sy2 > by1) {
                collides = true;
                break;
              }
            }
            if (collides) continue;
          }

          placedBoxes.push([sx1, sy1, sx2, sy2]);

          if (!isLowQ) {
            ctx.fillStyle = 'rgba(5, 8, 17, 0.8)';
            ctx.fillRect(
              n.x - textWidth / 2 - padX,
              labelY - padY,
              textWidth + padX * 2,
              fontSize + padY * 2,
            );
          }

          ctx.fillStyle = isEmphasized ? '#ffffff' : '#dbe8fb';
          ctx.fillText(n.node.label, n.x, labelY);
        }

        // 5. Selected Relationship Predicate Pill at Edge Midpoint
        if (selectedEdgeId) {
          const activeLink = links.find((l) => l.id === selectedEdgeId);
          if (activeLink) {
            const mx = (activeLink.source.x + activeLink.target.x) / 2;
            const my = (activeLink.source.y + activeLink.target.y) / 2;
            const predFont = Math.max(9.5, Math.min(12, 11 / Math.pow(t.k, 0.35)));
            ctx.font = `500 ${predFont}px "JetBrains Mono", ui-monospace, monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            const predText = activeLink.edge.relation;
            const pw = ctx.measureText(predText).width;
            const pPadX = 7 / t.k;
            const pPadY = 4 / t.k;

            ctx.fillStyle = 'rgba(8, 16, 32, 0.92)';
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.65)';
            ctx.lineWidth = 1.1 / t.k;
            ctx.fillRect(
              mx - pw / 2 - pPadX,
              my - predFont / 2 - pPadY,
              pw + pPadX * 2,
              predFont + pPadY * 2,
            );
            ctx.strokeRect(
              mx - pw / 2 - pPadX,
              my - predFont / 2 - pPadY,
              pw + pPadX * 2,
              predFont + pPadY * 2,
            );
            ctx.fillStyle = '#bae6fd';
            ctx.fillText(predText, mx, my);
          }
        }

        ctx.restore();
        rafId = window.requestAnimationFrame(render);
      };

      rafId = window.requestAnimationFrame(render);

      return () => {
        window.cancelAnimationFrame(rafId);
        sprites.clear();
        spriteCacheRef.current = null;
      };
    }, [dimensions]);

    return (
      <div ref={containerRef} className="network-canvas-wrap">
        <canvas
          ref={canvasRef}
          className="network-canvas"
          role="img"
          aria-label={`Interactive 2D knowledge graph with ${filtered.nodes.length} visible entities and ${filtered.edges.length} visible relationships`}
        />

        {filtered.nodes.length === 0 && (
          <div className="network-empty-state">
            <h3>
              {graph.nodes.length === 0
                ? 'No entities extracted from this document'
                : 'No entities match the active filters'}
            </h3>
            <p>
              {graph.nodes.length === 0
                ? 'Try ingesting a richer passage or launching one of the curated sample datasets.'
                : 'Adjust your entity type filters, cluster focus, or search query to reveal nodes.'}
            </p>
          </div>
        )}

        {tooltip && (
          <div
            className="network-tooltip"
            style={{
              left: Math.min(dimensions.width - 275, Math.max(12, tooltip.x + 16)),
              top: Math.min(dimensions.height - 110, Math.max(12, tooltip.y - 12)),
            }}
          >
            <div className="network-tooltip-head">
              <span
                className="entity-dot"
                style={{ background: tooltip.node.color }}
              />
              <span>{tooltip.node.node.label}</span>
            </div>
            <div className="network-tooltip-meta">
              <span>{tooltip.node.node.type}</span>
              <span>deg {tooltip.node.node.metrics.degree}</span>
              <span>PR {tooltip.node.node.metrics.pageRank.toFixed(3)}</span>
              <span>×{tooltip.node.node.mentionCount}</span>
            </div>
            <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Click to inspect · Double-click to focus neighborhood
            </span>
          </div>
        )}
      </div>
    );
  },
);
