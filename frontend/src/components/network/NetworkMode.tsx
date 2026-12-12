import { useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  Gauge,
  Maximize2,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  X,
  ZoomIn,
  ZoomOut,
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
import { NetworkCanvas, type NetworkCanvasHandle } from './NetworkCanvas';
import './NetworkMode.css';

export function NetworkMode() {
  const graph = useGraphStore((s) => s.graph);
  const filters = useGraphStore((s) => s.filters);
  const selectedNodeId = useGraphStore((s) => s.selectedNodeId);
  const selectedEdgeId = useGraphStore((s) => s.selectedEdgeId);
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

  const canvasRef = useRef<NetworkCanvasHandle | null>(null);
  const [filtersExpanded, setFiltersExpanded] = useState(true);

  const filtered = useMemo(
    () => selectFilteredGraph(graph, filters),
    [graph, filters],
  );

  const nodeLabelById = useMemo(
    () => new Map(graph.nodes.map((n) => [n.id, n.label])),
    [graph.nodes],
  );

  const selectedNode = useMemo(
    () => getNodeById(graph, selectedNodeId),
    [graph, selectedNodeId],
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
    return filtered.nodes
      .filter((n) => filtered.matchingSearchIds.has(n.id))
      .slice(0, 8);
  }, [filtered, filters.searchQuery]);

  const hasActiveFilter =
    filters.searchQuery.trim().length > 0 ||
    filters.activeEntityTypes.length !== ALL_ENTITY_TYPES.length ||
    !filters.showCooccurrence ||
    filters.minConfidence > 0 ||
    filters.focusedClusterId !== null;

  return (
    <div className="network-stage">
      <NetworkCanvas ref={canvasRef} />

      {/* Top-Left Floating Search, Filter & Cluster Controls */}
      <aside className="network-hud-left" aria-label="Network filters and search">
        <div className="network-hud-panel glass-panel-strong">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div className="search-input-wrap" style={{ flex: 1 }}>
              <Search size={14} className="search-input-icon" />
              <input
                type="text"
                className="search-input"
                placeholder="Search entities or aliases…"
                aria-label="Search entities"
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
              title="Toggle filters"
              onClick={() => setFiltersExpanded((v) => !v)}
            >
              <SlidersHorizontal size={14} />
            </button>
          </div>

          {searchResultNodes.length > 0 && (
            <div className="search-results-list" role="listbox" aria-label="Search matches">
              {searchResultNodes.map((node) => (
                <button
                  key={node.id}
                  type="button"
                  className="search-result-item"
                  onClick={() => canvasRef.current?.focusNode(node.id)}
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
              {/* Entity Type Filters */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                <div className="hud-section-head">
                  <span>Entity Types</span>
                  {hasActiveFilter && (
                    <button
                      type="button"
                      className="search-clear-btn"
                      style={{ position: 'static', fontSize: 11, color: 'var(--accent-cyan)' }}
                      onClick={resetFilters}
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

              {/* Cluster Isolation */}
              {graph.clusters.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  <div className="hud-section-head">
                    <span>Cluster Isolation</span>
                    <span className="mono-metric">{graph.clusters.length}</span>
                  </div>
                  <div className="filter-chip-grid">
                    <button
                      type="button"
                      className={`filter-chip ${
                        filters.focusedClusterId === null ? 'active' : ''
                      }`}
                      onClick={() => setFocusedCluster(null)}
                    >
                      All
                    </button>
                    {graph.clusters.map((cluster) => {
                      const isFocused = filters.focusedClusterId === cluster.id;
                      return (
                        <button
                          key={cluster.id}
                          type="button"
                          className={`filter-chip ${isFocused ? 'active' : ''}`}
                          onClick={() =>
                            setFocusedCluster(isFocused ? null : cluster.id)
                          }
                        >
                          <span
                            className="entity-dot"
                            style={{ background: getClusterColor(cluster.id) }}
                          />
                          <span>{cluster.label.replace(' Cluster', '')}</span>
                          <span className="mono-metric" style={{ fontSize: 10, opacity: 0.75 }}>
                            {cluster.size}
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

      {/* Right Floating Entity / Relationship Inspector */}
      {(selectedNode || selectedEdge) && (
        <aside className="network-inspector glass-panel-strong" aria-label="Selection details">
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
                    title="Focus neighborhood"
                    aria-label="Focus neighborhood"
                    onClick={() => canvasRef.current?.focusNode(selectedNode.id)}
                  >
                    <Crosshair size={14} />
                  </button>
                  <button
                    type="button"
                    className="canvas-ctrl-btn"
                    title="Close inspector"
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

              <div className="meta-strip">
                <span>
                  Method: <strong>{selectedEdge.extractionMethod}</strong>
                </span>
                <span>
                  Category: <strong>{selectedEdge.category}</strong>
                </span>
              </div>

              <div className="hud-section-head">
                <span>Source Evidence ({selectedEdge.evidence.length})</span>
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
                  onClick={() => selectNode(selectedEdge.source, true)}
                >
                  Inspect Source
                </button>
                <button
                  type="button"
                  className="icon-toggle-btn"
                  onClick={() => selectNode(selectedEdge.target, true)}
                >
                  Inspect Target
                </button>
              </div>
            </>
          )}
        </aside>
      )}

      {/* Bottom-Left Compact Legend & Visible Counts */}
      <div className="network-hud-bottom-left glass-panel">
        <span className="mono-metric">
          <strong>{filtered.nodes.length}</strong>/{graph.nodes.length} nodes ·{' '}
          <strong>{filtered.edges.length}</strong>/{graph.edges.length} edges
        </span>
        <span>
          <span className="legend-line direct" />
          Direct
        </span>
        <span>
          <span className="legend-line cooc" />
          Co-occur
        </span>
        <span className="badge-unverified" style={{ fontSize: 10.5 }}>
          NLP Unverified
        </span>
      </div>

      {/* Bottom-Right Canvas Controls */}
      <div
        className="network-hud-bottom-right glass-panel-strong"
        role="toolbar"
        aria-label="Network canvas controls"
      >
        <button
          type="button"
          className="canvas-ctrl-btn"
          title="Zoom in (+)"
          aria-label="Zoom in"
          onClick={() => canvasRef.current?.zoomIn()}
        >
          <ZoomIn size={15} />
        </button>
        <button
          type="button"
          className="canvas-ctrl-btn"
          title="Zoom out (-)"
          aria-label="Zoom out"
          onClick={() => canvasRef.current?.zoomOut()}
        >
          <ZoomOut size={15} />
        </button>
        <button
          type="button"
          className="canvas-ctrl-btn"
          title="Zoom to fit (F)"
          aria-label="Zoom to fit"
          onClick={() => canvasRef.current?.zoomToFit()}
        >
          <Maximize2 size={14} />
          <span>Fit</span>
        </button>
        <button
          type="button"
          className="canvas-ctrl-btn"
          title="Reset layout (R)"
          aria-label="Reset layout"
          onClick={() => canvasRef.current?.resetLayout()}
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
