import { useEffect, useMemo, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import {
  AlertTriangle,
  Crosshair,
  Gauge,
  Globe2,
  Maximize2,
  Network,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import {
  ALL_ENTITY_TYPES,
  getClusterColor,
  getEntityColor,
} from '../../theme/graphPalette';
import {
  getConnectedEdges,
  getEdgeById,
  getNodeById,
  selectFilteredGraph,
} from '../../utils/graphSelectors';
import { computeGalaxyLayout } from './galaxyLayout';
import { GalaxyScene, type GalaxyCameraCommand } from './GalaxyScene';
import '../network/NetworkMode.css';
import './GalaxyMode.css';

function detectWebGLSupport(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      canvas.getContext('webgl2') || canvas.getContext('webgl'),
    );
  } catch {
    return false;
  }
}

export function GalaxyMode() {
  const graph = useGraphStore((s) => s.graph);
  const filters = useGraphStore((s) => s.filters);
  const selectedNodeId = useGraphStore((s) => s.selectedNodeId);
  const selectedEdgeId = useGraphStore((s) => s.selectedEdgeId);
  const hoveredNodeId = useGraphStore((s) => s.hoveredNodeId);
  const lowQuality = useGraphStore((s) => s.lowQuality);

  const setSearchQuery = useGraphStore((s) => s.setSearchQuery);
  const toggleEntityType = useGraphStore((s) => s.toggleEntityType);
  const setShowCooccurrence = useGraphStore((s) => s.setShowCooccurrence);
  const setMinConfidence = useGraphStore((s) => s.setMinConfidence);
  const setFocusedCluster = useGraphStore((s) => s.setFocusedCluster);
  const resetFilters = useGraphStore((s) => s.resetFilters);
  const setLowQuality = useGraphStore((s) => s.setLowQuality);
  const selectNode = useGraphStore((s) => s.selectNode);
  const selectEdge = useGraphStore((s) => s.selectEdge);
  const clearSelection = useGraphStore((s) => s.clearSelection);
  const setViewMode = useGraphStore((s) => s.setViewMode);

  const [webglAvailable] = useState<boolean>(() => detectWebGLSupport());
  const [contextLost, setContextLost] = useState(false);
  const [filtersExpanded, setFiltersExpanded] = useState(true);
  const [cameraCommand, setCameraCommand] = useState<GalaxyCameraCommand | null>(
    null,
  );

  // In Galaxy Mode, keep other clusters visible (dimmed) when focusing a cluster
  // so inter-cluster bridges remain intact!
  const galaxyFiltered = useMemo(
    () =>
      selectFilteredGraph(graph, {
        ...filters,
        focusedClusterId: null,
      }),
    [graph, filters],
  );

  const layout = useMemo(
    () =>
      computeGalaxyLayout(
        graph,
        galaxyFiltered.nodes,
        galaxyFiltered.edges,
      ),
    [graph, galaxyFiltered.nodes, galaxyFiltered.edges],
  );

  const nodeLabelById = useMemo(
    () => new Map(graph.nodes.map((n) => [n.id, n.label])),
    [graph.nodes],
  );

  const selectedNode = useMemo(
    () => getNodeById(graph, selectedNodeId),
    [graph, selectedNodeId],
  );

  const hoveredNode = useMemo(
    () => getNodeById(graph, hoveredNodeId),
    [graph, hoveredNodeId],
  );

  const selectedEdge = useMemo(
    () => getEdgeById(graph, selectedEdgeId),
    [graph, selectedEdgeId],
  );

  const selectedNodeEdges = useMemo(
    () => (selectedNode ? getConnectedEdges(graph, selectedNode.id) : []),
    [graph, selectedNode],
  );

  const searchResultNodes = useMemo(() => {
    if (!filters.searchQuery.trim()) return [];
    return galaxyFiltered.nodes
      .filter((n) => galaxyFiltered.matchingSearchIds.has(n.id))
      .slice(0, 8);
  }, [galaxyFiltered, filters.searchQuery]);

  const hasActiveFilter =
    filters.searchQuery.trim().length > 0 ||
    filters.activeEntityTypes.length !== ALL_ENTITY_TYPES.length ||
    !filters.showCooccurrence ||
    filters.minConfidence > 0 ||
    filters.focusedClusterId !== null;

  const triggerCamera = (
    type: GalaxyCameraCommand['type'],
    id?: string,
  ) => {
    setCameraCommand({ type, id, nonce: Date.now() + Math.random() });
  };

  const handleReturnFullUniverse = () => {
    setFocusedCluster(null);
    clearSelection();
    triggerCamera('fit');
  };

  // Keyboard shortcuts (F fit, R reset, Esc clear)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape') {
        clearSelection();
        setFocusedCluster(null);
      } else if (e.key === 'f' || e.key === 'F') {
        triggerCamera('fit');
      } else if (e.key === 'r' || e.key === 'R') {
        handleReturnFullUniverse();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clearSelection, setFocusedCluster]);

  if (!webglAvailable || contextLost) {
    return (
      <div className="galaxy-stage">
        <div className="webgl-fallback">
          <AlertTriangle size={34} style={{ color: 'var(--accent-amber)' }} />
          <h3>
            {contextLost
              ? 'WebGL Rendering Context Interrupted'
              : 'WebGL Unavailable in This Browser'}
          </h3>
          <p>
            Galaxy 3D Mode requires hardware-accelerated WebGL. Your canonical graph,
            selections, and filters are fully preserved in Network 2D Mode.
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-primary"
              onClick={() => setViewMode('network')}
            >
              <Network size={15} />
              Switch to Network 2D Mode
            </button>
            {contextLost && (
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setContextLost(false)}
              >
                Retry 3D Context
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="galaxy-stage">
      <div className="galaxy-canvas-wrap">
        <Canvas
          dpr={lowQuality ? [1, 1.25] : [1, 2]}
          camera={{ position: [0, 12, 36], fov: 46, near: 0.2, far: 300 }}
          gl={{
            antialias: !lowQuality,
            powerPreference: lowQuality ? 'low-power' : 'high-performance',
          }}
          onPointerMissed={() => clearSelection()}
          onCreated={({ gl }) => {
            const dom = gl.domElement;
            const onLost = (e: Event) => {
              e.preventDefault();
              setContextLost(true);
            };
            dom.addEventListener('webglcontextlost', onLost, false);
          }}
        >
          <GalaxyScene
            layout={layout}
            matchingSearchIds={galaxyFiltered.matchingSearchIds}
            cameraCommand={cameraCommand}
          />
        </Canvas>
      </div>

      {galaxyFiltered.nodes.length === 0 && (
        <div className="network-empty-state">
          <h3>
            {graph.nodes.length === 0
              ? 'No entities extracted from this document'
              : 'No entities match the active filters'}
          </h3>
          <p>
            Adjust your entity type filters or reset filters to populate the 3D universe.
          </p>
        </div>
      )}

      {/* Top-Left Synchronized Search, Filters & Cluster Exploration */}
      <aside className="network-hud-left" aria-label="Galaxy search and filters">
        <div className="network-hud-panel glass-panel-strong">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div className="search-input-wrap" style={{ flex: 1 }}>
              <Search size={14} className="search-input-icon" />
              <input
                type="text"
                className="search-input"
                placeholder="Navigate to entity in 3D…"
                aria-label="Search 3D entities"
                value={filters.searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {filters.searchQuery && (
                <button
                  type="button"
                  className="search-clear-btn"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery('')}
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <button
              type="button"
              className={`canvas-ctrl-btn ${filtersExpanded ? 'active' : ''}`}
              aria-expanded={filtersExpanded}
              aria-label="Toggle filter panel"
              onClick={() => setFiltersExpanded((v) => !v)}
            >
              <SlidersHorizontal size={14} />
            </button>
          </div>

          {searchResultNodes.length > 0 && (
            <div className="search-results-list" role="listbox" aria-label="3D search matches">
              {searchResultNodes.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  className="search-result-item"
                  onClick={() => {
                    selectNode(node.id, true);
                    triggerCamera('focusNode', node.id);
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                    <span
                      className="entity-dot"
                      style={{ background: getEntityColor(node.type) }}
                    />
                    {node.label}
                  </span>
                  <span className="mono-metric" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                    {node.type}
                  </span>
                </button>
              ))}
            </div>
          )}

          {filtersExpanded && (
            <>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                <div className="hud-section-head">
                  <span>Entity Types</span>
                  {hasActiveFilter && (
                    <button
                      type="button"
                      className="search-clear-btn"
                      style={{ position: 'static', fontSize: 11, color: 'var(--accent-cyan)' }}
                      onClick={() => {
                        resetFilters();
                        triggerCamera('fit');
                      }}
                    >
                      Reset all
                    </button>
                  )}
                </div>
                <div className="filter-chip-grid">
                  {ALL_ENTITY_TYPES.map((type) => {
                    const count = graph.analytics.typeDistribution[type] ?? 0;
                    if (count === 0) return null;
                    const active = filters.activeEntityTypes.includes(type);
                    return (
                      <button
                        key={type}
                        type="button"
                        className={`filter-chip ${active ? 'active' : 'muted'}`}
                        aria-pressed={active}
                        onClick={() => toggleEntityType(type)}
                      >
                        <span
                          className="entity-dot"
                          style={{ background: getEntityColor(type) }}
                        />
                        <span>{type}</span>
                        <span className="mono-metric" style={{ fontSize: 10, opacity: 0.75 }}>
                          {count}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Cluster Constellations */}
              {layout.clusters.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  <div className="hud-section-head">
                    <span>Cluster Constellations</span>
                    <span className="mono-metric">{layout.clusters.length}</span>
                  </div>
                  <div className="filter-chip-grid">
                    <button
                      type="button"
                      className={`filter-chip ${
                        filters.focusedClusterId === null ? 'active' : ''
                      }`}
                      onClick={handleReturnFullUniverse}
                    >
                      Full Universe
                    </button>
                    {layout.clusters.map((cluster) => {
                      const isFocused = filters.focusedClusterId === cluster.id;
                      return (
                        <button
                          key={cluster.id}
                          type="button"
                          className={`filter-chip ${isFocused ? 'active' : ''}`}
                          onClick={() => {
                            if (isFocused) {
                              setFocusedCluster(null);
                              triggerCamera('fit');
                            } else {
                              setFocusedCluster(cluster.id);
                              triggerCamera('focusCluster', cluster.id);
                            }
                          }}
                        >
                          <span
                            className="entity-dot"
                            style={{ background: getClusterColor(cluster.id) }}
                          />
                          <span>{cluster.label.replace(' Cluster', '')}</span>
                          <span className="mono-metric" style={{ fontSize: 10, opacity: 0.75 }}>
                            {cluster.nodeIds.length}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Relationship Controls */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <div className="hud-section-head">
                  <span>Relationships</span>
                  <span className="mono-metric">
                    min {Math.round(filters.minConfidence * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={0.9}
                  step={0.05}
                  aria-label="Minimum edge confidence"
                  style={{ width: '100%', accentColor: 'var(--accent-cyan)' }}
                  value={filters.minConfidence}
                  onChange={(e) => setMinConfidence(Number(e.target.value))}
                />
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={filters.showCooccurrence}
                    onChange={(e) => setShowCooccurrence(e.target.checked)}
                  />
                  <span>Show sentence co-occurrence edges</span>
                </label>
              </div>
            </>
          )}
        </div>
      </aside>

      {/* Right Synchronized Entity / Edge Inspector */}
      {(selectedNode || selectedEdge) && (
        <aside className="network-inspector glass-panel-strong" aria-label="3D selection details">
          {selectedNode && (
            <>
              <div className="inspector-head">
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      className="entity-dot"
                      style={{ background: getEntityColor(selectedNode.type) }}
                    />
                    <h3 className="inspector-title">{selectedNode.label}</h3>
                  </div>
                  <div className="mono-metric" style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                    {selectedNode.type} · {selectedNode.clusterId} · ×{selectedNode.mentionCount} mentions
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <button
                    type="button"
                    className="canvas-ctrl-btn"
                    title="Fly camera to entity"
                    aria-label="Fly camera to entity"
                    onClick={() => triggerCamera('focusNode', selectedNode.id)}
                  >
                    <Crosshair size={14} />
                  </button>
                  <button
                    type="button"
                    className="canvas-ctrl-btn"
                    aria-label="Close inspector"
                    onClick={clearSelection}
                  >
                    <X size={14} />
                  </button>
                </div>
              </div>

              {selectedNode.aliases.length > 0 && (
                <div className="meta-strip">
                  <span>
                    Aliases: <strong>{selectedNode.aliases.join(', ')}</strong>
                  </span>
                </div>
              )}

              <div className="inspector-metrics">
                <div className="inspector-metric-box">
                  <span className="metric-label">Degree</span>
                  <span className="mono-metric" style={{ fontSize: 15, fontWeight: 600 }}>
                    {selectedNode.metrics.degree}
                  </span>
                </div>
                <div className="inspector-metric-box">
                  <span className="metric-label">PageRank</span>
                  <span className="mono-metric" style={{ fontSize: 15, fontWeight: 600 }}>
                    {selectedNode.metrics.pageRank.toFixed(3)}
                  </span>
                </div>
                <div className="inspector-metric-box">
                  <span className="metric-label">Betweenness</span>
                  <span className="mono-metric" style={{ fontSize: 15, fontWeight: 600 }}>
                    {selectedNode.metrics.betweenness.toFixed(3)}
                  </span>
                </div>
              </div>

              <div className="hud-section-head">
                <span>Connected Relationships ({selectedNodeEdges.length})</span>
                <span className="badge-unverified" style={{ fontSize: 10 }}>
                  Unverified
                </span>
              </div>

              <div className="inspector-edge-list">
                {selectedNodeEdges.map((edge) => {
                  const otherId =
                    edge.source === selectedNode.id ? edge.target : edge.source;
                  return (
                    <button
                      key={edge.id}
                      type="button"
                      className="inspector-edge-item"
                      onClick={() => selectEdge(edge.id, true)}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, width: '100%' }}>
                        <strong style={{ fontSize: 12.5 }}>
                          {edge.directed ? (edge.source === selectedNode.id ? '→ ' : '← ') : '↔ '}
                          {nodeLabelById.get(otherId) ?? otherId}
                        </strong>
                        <span
                          className={`edge-predicate ${
                            edge.category === 'cooccurrence' ? 'cooc' : ''
                          }`}
                          style={{ fontSize: 10.5 }}
                        >
                          {edge.relation}
                        </span>
                      </div>
                      {edge.evidence[0] && (
                        <p className="relation-quote">“{edge.evidence[0].quote}”</p>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {selectedEdge && (
            <>
              <div className="inspector-head">
                <div>
                  <h3 className="inspector-title" style={{ fontSize: 14.5 }}>
                    {nodeLabelById.get(selectedEdge.source) ?? selectedEdge.source}{' '}
                    {selectedEdge.directed ? '→' : '↔'}{' '}
                    {nodeLabelById.get(selectedEdge.target) ?? selectedEdge.target}
                  </h3>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                    <span
                      className={`edge-predicate ${
                        selectedEdge.category === 'cooccurrence' ? 'cooc' : ''
                      }`}
                    >
                      {selectedEdge.relation}
                    </span>
                    <span className="badge-unverified">
                      <ShieldAlert size={11} />
                      Unverified · {Math.round(selectedEdge.confidence * 100)}%
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  className="canvas-ctrl-btn"
                  aria-label="Close inspector"
                  onClick={clearSelection}
                >
                  <X size={14} />
                </button>
              </div>

              <div className="inspector-edge-list">
                {selectedEdge.evidence.map((ev, idx) => (
                  <div key={`${ev.sentenceId}-${idx}`} className="edge-row">
                    <p className="edge-quote">“{ev.quote}”</p>
                    <span className="mono-metric" style={{ fontSize: 10.5, color: 'var(--text-muted)' }}>
                      {ev.sentenceId} · chars {ev.startChar}–{ev.endChar} · {Math.round(ev.confidence * 100)}%
                    </span>
                  </div>
                ))}
              </div>

              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="icon-toggle-btn"
                  onClick={() => {
                    selectNode(selectedEdge.source, true);
                    triggerCamera('focusNode', selectedEdge.source);
                  }}
                >
                  Fly to Source
                </button>
                <button
                  type="button"
                  className="icon-toggle-btn"
                  onClick={() => {
                    selectNode(selectedEdge.target, true);
                    triggerCamera('focusNode', selectedEdge.target);
                  }}
                >
                  Fly to Target
                </button>
              </div>
            </>
          )}
        </aside>
      )}

      {/* Subtle Hover Readout */}
      {hoveredNode && hoveredNode.id !== selectedNodeId && (
        <div className="galaxy-hover-pill glass-panel-strong">
          <span
            className="entity-dot"
            style={{ background: getEntityColor(hoveredNode.type) }}
          />
          <strong>{hoveredNode.label}</strong>
          <span className="mono-metric" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
            {hoveredNode.type} · deg {hoveredNode.metrics.degree} · PR{' '}
            {hoveredNode.metrics.pageRank.toFixed(3)}
          </span>
        </div>
      )}

      {/* Bottom-Left Compact 3D Legend */}
      <div className="network-hud-bottom-left glass-panel">
        <span className="mono-metric">
          <strong>{layout.nodes.length}</strong>/{graph.nodes.length} nodes ·{' '}
          <strong>{layout.edges.length}</strong>/{graph.edges.length} edges ·{' '}
          <strong>{layout.clusters.length}</strong> constellations
        </span>
        <span>
          <span className="legend-line direct" />
          Direct
        </span>
        <span>
          <span className="legend-line cooc" />
          Co-occur
        </span>
      </div>

      {/* Bottom-Right 3D Camera & Performance Controls */}
      <div
        className="network-hud-bottom-right glass-panel-strong"
        role="toolbar"
        aria-label="Galaxy camera controls"
      >
        {(filters.focusedClusterId || selectedNodeId) && (
          <button
            type="button"
            className="canvas-ctrl-btn active"
            title="Return to full universe"
            onClick={handleReturnFullUniverse}
          >
            <Globe2 size={14} />
            <span>Full Universe</span>
          </button>
        )}
        <button
          type="button"
          className="canvas-ctrl-btn"
          title="Zoom to fit (F)"
          aria-label="Zoom to fit"
          onClick={() => triggerCamera('fit')}
        >
          <Maximize2 size={14} />
          <span>Fit</span>
        </button>
        <button
          type="button"
          className="canvas-ctrl-btn"
          title="Reset camera (R)"
          aria-label="Reset camera"
          onClick={handleReturnFullUniverse}
        >
          <RotateCcw size={14} />
          <span>Reset</span>
        </button>
        <button
          type="button"
          className={`canvas-ctrl-btn ${lowQuality ? 'active' : ''}`}
          aria-pressed={lowQuality}
          title="Toggle low-quality performance mode"
          onClick={() => setLowQuality(!lowQuality)}
        >
          <Gauge size={14} />
          <span>{lowQuality ? 'Perf: Low' : 'Perf: High'}</span>
        </button>
      </div>
    </div>
  );
}
