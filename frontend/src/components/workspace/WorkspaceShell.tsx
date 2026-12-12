import { useMemo } from 'react';
import {
  ArrowLeft,
  Globe2,
  Network,
  RotateCcw,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import { getClusterColor, getEntityColor } from '../../theme/graphPalette';
import { NetworkMode } from '../network/NetworkMode';
import './WorkspaceShell.css';

export function WorkspaceShell() {
  const graph = useGraphStore((s) => s.graph);
  const viewMode = useGraphStore((s) => s.viewMode);
  const selectedNodeId = useGraphStore((s) => s.selectedNodeId);
  const reducedMotion = useGraphStore((s) => s.reducedMotion);
  const setScreen = useGraphStore((s) => s.setScreen);
  const setViewMode = useGraphStore((s) => s.setViewMode);
  const selectNode = useGraphStore((s) => s.selectNode);
  const setReducedMotion = useGraphStore((s) => s.setReducedMotion);
  const startChoreography = useGraphStore((s) => s.startChoreography);

  const nodeLabelById = useMemo(
    () => new Map(graph.nodes.map((n) => [n.id, n.label])),
    [graph.nodes],
  );

  const visibleEdges = useMemo(() => {
    if (!selectedNodeId) return graph.edges;
    return graph.edges.filter(
      (e) => e.source === selectedNodeId || e.target === selectedNodeId,
    );
  }, [graph.edges, selectedNodeId]);

  const selectedNode = useMemo(
    () => graph.nodes.find((n) => n.id === selectedNodeId) ?? null,
    [graph.nodes, selectedNodeId],
  );

  return (
    <div className="workspace-root">
      <header className="workspace-bar">
        <div className="workspace-bar-left">
          <button
            type="button"
            className="icon-toggle-btn"
            onClick={() => setScreen('landing')}
          >
            <ArrowLeft size={14} />
            New Ingestion
          </button>

          <div className="workspace-title-block">
            <span className="workspace-title">{graph.title}</span>
            <span className="workspace-meta">
              {graph.engine.mode} · {graph.engine.nlp} · {graph.engine.graph}
            </span>
          </div>
        </div>

        <div className="workspace-bar-right">
          <div className="view-mode-switch" role="group" aria-label="Graph view mode">
            <button
              type="button"
              className={`view-mode-btn ${viewMode === 'galaxy' ? 'active' : ''}`}
              onClick={() => setViewMode('galaxy')}
            >
              <Globe2 size={14} />
              Galaxy 3D
            </button>
            <button
              type="button"
              className={`view-mode-btn ${viewMode === 'network' ? 'active' : ''}`}
              onClick={() => setViewMode('network')}
            >
              <Network size={14} />
              Network 2D
            </button>
          </div>

          <button
            type="button"
            className="icon-toggle-btn"
            onClick={startChoreography}
            title="Replay 6-stage Text-to-Universe choreography"
          >
            <RotateCcw size={13} />
            Replay Synthesis
          </button>

          <button
            type="button"
            className={`icon-toggle-btn ${reducedMotion ? 'active' : ''}`}
            onClick={() => setReducedMotion(!reducedMotion)}
            aria-pressed={reducedMotion}
          >
            <Sparkles size={13} />
            {reducedMotion ? 'Reduced Motion' : 'Full Motion'}
          </button>
        </div>
      </header>

      {viewMode === 'network' ? (
        <NetworkMode />
      ) : (
        <main className="workspace-body">
          <div className="stage-notice">
            <div>
              <strong>Galaxy 3D Mode (Scheduled for Phase 2E)</strong> — Your canonical
              graph ({graph.analytics.nodeCount} entities, {graph.analytics.edgeCount}{' '}
              relationships), active selection
              {selectedNode ? ` ("${selectedNode.label}")` : ''}, and filters are
              preserved in Zustand. Switch back to <strong>Network 2D</strong> anytime
              without losing state.
            </div>
            <span className="badge-unverified">
              <ShieldAlert size={12} />
              NLP Extracted · Unverified
            </span>
          </div>

          {/* Real NetworkX Analytics Summary */}
          <section className="analytics-grid" aria-label="Graph analytics">
            <div className="metric-card glass-panel">
              <span className="metric-label">Entities</span>
              <span className="metric-value">{graph.analytics.nodeCount}</span>
              <span className="metric-sub">Deduplicated canonical nodes</span>
            </div>
            <div className="metric-card glass-panel">
              <span className="metric-label">Relationships</span>
              <span className="metric-value">{graph.analytics.edgeCount}</span>
              <span className="metric-sub">
                {graph.analytics.directEdgeCount} direct ·{' '}
                {graph.analytics.cooccurrenceEdgeCount} co-occur
              </span>
            </div>
            <div className="metric-card glass-panel">
              <span className="metric-label">Clusters</span>
              <span className="metric-value">{graph.analytics.clusterCount}</span>
              <span className="metric-sub">
                {graph.analytics.componentCount} connected component(s)
              </span>
            </div>
            <div className="metric-card glass-panel">
              <span className="metric-label">Density</span>
              <span className="metric-value">{graph.analytics.density.toFixed(3)}</span>
              <span className="metric-sub">
                {graph.sources[0]?.sentences.length ?? 0} indexed sentences
              </span>
            </div>
          </section>

          {/* Actual Pipeline Stage Timings */}
          <section className="data-card glass-panel" aria-label="Pipeline telemetry">
            <div className="data-card-header">
              <h2 className="data-card-title">Pipeline Stage Telemetry</h2>
              <span className="mono-metric" style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                id: {graph.id}
              </span>
            </div>
            <div className="pipeline-row">
              {graph.pipelineStages.map((stage) => (
                <div key={stage.stage} className="pipeline-pill">
                  {stage.stage}: <strong>{stage.itemCount}</strong> items ({stage.durationMs} ms)
                </div>
              ))}
            </div>
          </section>

          {/* Real Entities & Evidence-Backed Edges */}
          <section className="workspace-columns">
            <div className="data-card glass-panel">
              <div className="data-card-header">
                <h2 className="data-card-title">
                  Extracted Entities ({graph.nodes.length})
                </h2>
                {selectedNode && (
                  <button
                    type="button"
                    className="icon-toggle-btn"
                    onClick={() => selectNode(null)}
                  >
                    Clear filter
                  </button>
                )}
              </div>

              <div className="entity-chip-list">
                {graph.nodes.map((node) => {
                  const isSelected = node.id === selectedNodeId;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      className={`entity-chip ${isSelected ? 'selected' : ''}`}
                      onClick={() => selectNode(isSelected ? null : node.id, false)}
                      title={`${node.type} · ${node.clusterId} · PageRank ${node.metrics.pageRank}`}
                    >
                      <span
                        className="entity-dot"
                        style={{ background: getEntityColor(node.type) }}
                      />
                      <span>{node.label}</span>
                      <span
                        className="mono-metric"
                        style={{ fontSize: 10.5, color: 'var(--text-muted)' }}
                      >
                        ×{node.mentionCount}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="data-card-header" style={{ marginTop: 6 }}>
                <h3 className="data-card-title">Clusters ({graph.clusters.length})</h3>
              </div>
              <div className="pipeline-row">
                {graph.clusters.map((cluster) => (
                  <span key={cluster.id} className="pipeline-pill">
                    <span
                      className="entity-dot"
                      style={{
                        display: 'inline-block',
                        marginRight: 6,
                        background: getClusterColor(cluster.id),
                      }}
                    />
                    {cluster.label} ({cluster.size})
                  </span>
                ))}
              </div>
            </div>

            <div className="data-card glass-panel">
              <div className="data-card-header">
                <h2 className="data-card-title">
                  {selectedNode
                    ? `Relationships for "${selectedNode.label}" (${visibleEdges.length})`
                    : `Evidence-Backed Relationships (${visibleEdges.length})`}
                </h2>
              </div>

              <div className="edge-list">
                {visibleEdges.length === 0 ? (
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: 0 }}>
                    No relationships found for this selection.
                  </p>
                ) : (
                  visibleEdges.map((edge) => (
                    <article key={edge.id} className="edge-row">
                      <div className="edge-row-top">
                        <div>
                          <strong>{nodeLabelById.get(edge.source) ?? edge.source}</strong>{' '}
                          <span style={{ color: 'var(--text-muted)' }}>
                            {edge.directed ? '→' : '↔'}
                          </span>{' '}
                          <strong>{nodeLabelById.get(edge.target) ?? edge.target}</strong>
                        </div>
                        <span
                          className={`edge-predicate ${
                            edge.category === 'cooccurrence' ? 'cooc' : ''
                          }`}
                        >
                          {edge.relation} · {Math.round(edge.confidence * 100)}%
                        </span>
                      </div>
                      {edge.evidence[0] && (
                        <p className="edge-quote">“{edge.evidence[0].quote}”</p>
                      )}
                    </article>
                  ))
                )}
              </div>
            </div>
          </section>
        </main>
      )}
    </div>
  );
}
