import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertCircle,
  ArrowDownUp,
  BookOpen,
  ChevronDown,
  ChevronRight,
  FileSearch,
  GitBranch,
  Loader2,
  Route,
  ShieldAlert,
  X,
} from 'lucide-react';
import { computeShortestPath } from '../../services/api';
import { useGraphStore } from '../../store/useGraphStore';
import { getClusterColor, getEntityColor } from '../../theme/graphPalette';
import {
  getConnectedEdges,
  getEdgeById,
  getNodeById,
} from '../../utils/graphSelectors';
import { SourceTextHighlighter } from './SourceTextHighlighter';
import './EvidenceExplorer.css';

type DrawerTab = 'inspector' | 'source' | 'path';

export function EvidenceExplorer() {
  const graph = useGraphStore((s) => s.graph);
  const evidenceOpen = useGraphStore((s) => s.evidenceOpen);
  const selectedNodeId = useGraphStore((s) => s.selectedNodeId);
  const selectedEdgeId = useGraphStore((s) => s.selectedEdgeId);
  const pathSourceNodeId = useGraphStore((s) => s.pathSourceNodeId);
  const pathTargetNodeId = useGraphStore((s) => s.pathTargetNodeId);
  const activePath = useGraphStore((s) => s.activePath);
  const isComputingPath = useGraphStore((s) => s.isComputingPath);
  const reducedMotion = useGraphStore((s) => s.reducedMotion);

  const setEvidenceOpen = useGraphStore((s) => s.setEvidenceOpen);
  const selectNode = useGraphStore((s) => s.selectNode);
  const selectEdge = useGraphStore((s) => s.selectEdge);
  const setFocusedCluster = useGraphStore((s) => s.setFocusedCluster);
  const setPathEndpoints = useGraphStore((s) => s.setPathEndpoints);
  const setActivePath = useGraphStore((s) => s.setActivePath);
  const setComputingPath = useGraphStore((s) => s.setComputingPath);
  const clearPath = useGraphStore((s) => s.clearPath);

  const [activeTab, setActiveTab] = useState<DrawerTab>('inspector');
  const [activeMentionIdx, setActiveMentionIdx] = useState(0);
  const [activeEvidenceIdx, setActiveEvidenceIdx] = useState(0);
  const [showMetrics, setShowMetrics] = useState(true);
  const [showMentions, setShowMentions] = useState(true);
  const [pathError, setPathError] = useState<string | null>(null);

  const selectedNode = useMemo(
    () => getNodeById(graph, selectedNodeId),
    [graph, selectedNodeId],
  );
  const selectedEdge = useMemo(
    () => getEdgeById(graph, selectedEdgeId),
    [graph, selectedEdgeId],
  );

  // Reset sub-indices when selection changes, preserving the user's active drawer tab
  useEffect(() => {
    setActiveMentionIdx(0);
    setActiveEvidenceIdx(0);
  }, [selectedNodeId, selectedEdgeId]);

  const nodeById = useMemo(
    () => new Map(graph.nodes.map((n) => [n.id, n])),
    [graph.nodes],
  );
  const edgeById = useMemo(
    () => new Map(graph.edges.map((e) => [e.id, e])),
    [graph.edges],
  );
  const clusterById = useMemo(
    () => new Map(graph.clusters.map((c) => [c.id, c])),
    [graph.clusters],
  );
  const sentenceById = useMemo(() => {
    const map = new Map<string, { text: string; startChar: number; endChar: number }>();
    for (const src of graph.sources) {
      for (const s of src.sentences) {
        map.set(s.id, { text: s.text, startChar: s.startChar, endChar: s.endChar });
      }
    }
    return map;
  }, [graph.sources]);

  const nodeRelationships = useMemo(() => {
    if (!selectedNode) return { outgoing: [], incoming: [], undirected: [] };
    const all = getConnectedEdges(graph, selectedNode.id);
    return {
      outgoing: all.filter((e) => e.directed && e.source === selectedNode.id),
      incoming: all.filter((e) => e.directed && e.target === selectedNode.id),
      undirected: all.filter((e) => !e.directed),
    };
  }, [graph, selectedNode]);

  // Determine active source document and highlight ranges for SourceTextHighlighter
  const sourceViewData = useMemo(() => {
    const defaultSource = graph.sources[0];

    if (selectedEdge) {
      const ev = selectedEdge.evidence[activeEvidenceIdx] ?? selectedEdge.evidence[0];
      const source =
        graph.sources.find((s) => s.id === ev?.sourceId) ?? defaultSource;
      const srcNode = nodeById.get(selectedEdge.source);
      const tgtNode = nodeById.get(selectedEdge.target);

      const mentionRanges: Array<{
        startChar: number;
        endChar: number;
        entityType: NonNullable<typeof srcNode>['type'];
        label: string;
      }> = [];
      for (const n of [srcNode, tgtNode]) {
        if (!n) continue;
        for (const m of n.mentions) {
          if (source && m.sourceId === source.id) {
            mentionRanges.push({
              startChar: m.startChar,
              endChar: m.endChar,
              entityType: n.type,
              label: n.label,
            });
          }
        }
      }

      return {
        source,
        activeRange: ev
          ? {
              startChar: ev.startChar,
              endChar: ev.endChar,
              sentenceId: ev.sentenceId,
              label: selectedEdge.relation,
            }
          : null,
        mentionRanges,
      };
    }

    if (selectedNode) {
      const mention =
        selectedNode.mentions[activeMentionIdx] ?? selectedNode.mentions[0];
      const source =
        graph.sources.find((s) => s.id === mention?.sourceId) ?? defaultSource;
      const sent = mention ? sentenceById.get(mention.sentenceId) : undefined;

      return {
        source,
        activeRange: sent
          ? {
              startChar: sent.startChar,
              endChar: sent.endChar,
              sentenceId: mention?.sentenceId,
              label: selectedNode.label,
            }
          : mention
            ? {
                startChar: mention.startChar,
                endChar: mention.endChar,
                sentenceId: mention.sentenceId,
                label: selectedNode.label,
              }
            : null,
        mentionRanges: selectedNode.mentions
          .filter((m) => !source || m.sourceId === source.id)
          .map((m) => ({
            startChar: m.startChar,
            endChar: m.endChar,
            entityType: selectedNode.type,
            label: selectedNode.label,
          })),
      };
    }

    // No selection: show all entity mentions cleanly
    return {
      source: defaultSource,
      activeRange: null,
      mentionRanges: graph.nodes.flatMap((n) =>
        n.mentions
          .filter((m) => !defaultSource || m.sourceId === defaultSource.id)
          .map((m) => ({
            startChar: m.startChar,
            endChar: m.endChar,
            entityType: n.type,
            label: n.label,
          })),
      ),
    };
  }, [
    graph,
    selectedNode,
    selectedEdge,
    activeMentionIdx,
    activeEvidenceIdx,
    nodeById,
    sentenceById,
  ]);

  const sortedNodes = useMemo(
    () => [...graph.nodes].sort((a, b) => a.label.localeCompare(b.label)),
    [graph.nodes],
  );

  async function handleFindPath() {
    setPathError(null);
    if (!pathSourceNodeId || !pathTargetNodeId) {
      setPathError('Select both a starting entity and a destination entity.');
      return;
    }
    setComputingPath(true);
    try {
      const result = await computeShortestPath({
        graph,
        sourceNodeId: pathSourceNodeId,
        targetNodeId: pathTargetNodeId,
      });
      setActivePath(result);
    } catch (err) {
      setActivePath(null);
      setPathError(
        err instanceof Error
          ? err.message
          : 'Unable to reach /api/path on the backend.',
      );
    } finally {
      setComputingPath(false);
    }
  }

  const drawerMotion = reducedMotion
    ? {
        initial: { x: 0, opacity: 1 },
        animate: { x: 0, opacity: 1 },
        exit: { x: 0, opacity: 0 },
        transition: { duration: 0 },
      }
    : {
        initial: { x: '100%', opacity: 0.8 },
        animate: { x: 0, opacity: 1 },
        exit: { x: '100%', opacity: 0.7 },
        transition: { duration: 0.26, ease: [0.22, 1, 0.36, 1] as const },
      };

  return (
    <AnimatePresence>
      {evidenceOpen && (
        <motion.aside
          key="evidence-drawer"
          className="evidence-drawer"
          aria-label="Evidence Explorer and Shortest Path Panel"
          {...drawerMotion}
        >
      <header className="evidence-drawer-header">
        <div className="evidence-tabs" role="tablist" aria-label="Evidence explorer views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'inspector'}
            className={`evidence-tab-btn ${activeTab === 'inspector' ? 'active' : ''}`}
            onClick={() => setActiveTab('inspector')}
          >
            <FileSearch size={13} />
            Inspector
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'source'}
            className={`evidence-tab-btn ${activeTab === 'source' ? 'active' : ''}`}
            onClick={() => setActiveTab('source')}
          >
            <BookOpen size={13} />
            Source Text
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'path'}
            className={`evidence-tab-btn ${activeTab === 'path' ? 'active' : ''}`}
            onClick={() => setActiveTab('path')}
          >
            <Route size={13} />
            Path
            {activePath?.found && (
              <span className="format-chip" style={{ padding: '0 5px', fontSize: 10 }}>
                {activePath.hops}
              </span>
            )}
          </button>
        </div>

        <button
          type="button"
          className="canvas-ctrl-btn"
          aria-label="Close Evidence Explorer"
          onClick={() => setEvidenceOpen(false)}
        >
          <X size={15} />
        </button>
      </header>

      <div className="evidence-drawer-body">
        {/* TAB 1: INSPECTOR */}
        {activeTab === 'inspector' && (
          <>
            {selectedNode && (
              <>
                <div className="ev-entity-header">
                  <div className="ev-entity-title-row">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                      <span
                        className="entity-dot"
                        style={{
                          width: 10,
                          height: 10,
                          background: getEntityColor(selectedNode.type),
                        }}
                      />
                      <h2 className="ev-entity-name">{selectedNode.label}</h2>
                    </div>
                    <span className="format-chip">{selectedNode.type}</span>
                  </div>
                  <span className="ev-id-line">id: {selectedNode.id}</span>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 4 }}>
                    <button
                      type="button"
                      className="filter-chip"
                      onClick={() => setFocusedCluster(selectedNode.clusterId)}
                      title="Focus this community in the graph"
                    >
                      <span
                        className="entity-dot"
                        style={{ background: getClusterColor(selectedNode.clusterId) }}
                      />
                      {clusterById.get(selectedNode.clusterId)?.label ??
                        selectedNode.clusterId}
                    </button>
                    <span className="format-chip">
                      ×{selectedNode.mentionCount} mention
                      {selectedNode.mentionCount === 1 ? '' : 's'}
                    </span>
                  </div>

                  {selectedNode.aliases.length > 0 && (
                    <div className="meta-strip" style={{ marginTop: 4 }}>
                      <span>
                        Aliases: <strong>{selectedNode.aliases.join(', ')}</strong>
                      </span>
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="ev-link-btn"
                      onClick={() => setActiveTab('source')}
                    >
                      <BookOpen size={12} />
                      View Mentions in Source
                    </button>
                    <button
                      type="button"
                      className="ev-link-btn"
                      onClick={() => {
                        setPathEndpoints(selectedNode.id, pathTargetNodeId);
                        setActiveTab('path');
                      }}
                    >
                      <Route size={12} />
                      Trace Path From Here
                    </button>
                  </div>
                </div>

                {/* Expandable Metrics */}
                <div className="ev-section">
                  <button
                    type="button"
                    className="ev-group-toggle"
                    onClick={() => setShowMetrics((v) => !v)}
                  >
                    <span>Graph Centrality Metrics</span>
                    {showMetrics ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  </button>
                  {showMetrics && (
                    <div className="ev-metrics-grid">
                      <div className="ev-metric-tile">
                        <span className="metric-label">Degree</span>
                        <span className="ev-metric-val">
                          {selectedNode.metrics.degree}
                        </span>
                      </div>
                      <div className="ev-metric-tile">
                        <span className="metric-label">PageRank</span>
                        <span className="ev-metric-val">
                          {selectedNode.metrics.pageRank.toFixed(4)}
                        </span>
                      </div>
                      <div className="ev-metric-tile">
                        <span className="metric-label">Betweenness</span>
                        <span className="ev-metric-val">
                          {selectedNode.metrics.betweenness.toFixed(4)}
                        </span>
                      </div>
                      <div className="ev-metric-tile">
                        <span className="metric-label">Salience</span>
                        <span className="ev-metric-val">
                          {selectedNode.salience.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Incoming & Outgoing Relationships */}
                <div className="ev-section">
                  <div className="hud-section-head">
                    <span>
                      Relationships (
                      {nodeRelationships.outgoing.length +
                        nodeRelationships.incoming.length +
                        nodeRelationships.undirected.length}
                      )
                    </span>
                    <span className="badge-unverified" style={{ fontSize: 10 }}>
                      Unverified
                    </span>
                  </div>

                  {nodeRelationships.outgoing.length +
                    nodeRelationships.incoming.length +
                    nodeRelationships.undirected.length ===
                  0 ? (
                    <div className="source-empty-box">
                      No relationships connected to this entity.
                    </div>
                  ) : (
                    <div className="inspector-edge-list">
                      {[
                        ...nodeRelationships.outgoing.map((edge) => ({
                          edge,
                          dir: '→',
                          otherId: edge.target,
                        })),
                        ...nodeRelationships.incoming.map((edge) => ({
                          edge,
                          dir: '←',
                          otherId: edge.source,
                        })),
                        ...nodeRelationships.undirected.map((edge) => ({
                          edge,
                          dir: '↔',
                          otherId:
                            edge.source === selectedNode.id
                              ? edge.target
                              : edge.source,
                        })),
                      ].map(({ edge, dir, otherId }) => (
                        <button
                          key={edge.id}
                          type="button"
                          className="inspector-edge-item"
                          onClick={() => selectEdge(edge.id, true)}
                        >
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              gap: 6,
                              width: '100%',
                              alignItems: 'center',
                            }}
                          >
                            <strong style={{ fontSize: 12.5 }}>
                              {dir} {nodeById.get(otherId)?.label ?? otherId}
                            </strong>
                            <span
                              className={`edge-predicate ${
                                edge.category === 'cooccurrence' ? 'cooc' : ''
                              }`}
                              style={{ fontSize: 10.5 }}
                            >
                              {edge.relation} · {Math.round(edge.confidence * 100)}%
                            </span>
                          </div>
                          {edge.evidence[0] && (
                            <p className="relation-quote">
                              “{edge.evidence[0].quote}”
                            </p>
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Supporting Source Sentences for Mentions */}
                <div className="ev-section">
                  <button
                    type="button"
                    className="ev-group-toggle"
                    onClick={() => setShowMentions((v) => !v)}
                  >
                    <span>Source Mentions ({selectedNode.mentions.length})</span>
                    {showMentions ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                  </button>
                  {showMentions && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      {selectedNode.mentions.length === 0 ? (
                        <div className="source-empty-box">
                          No recorded source mentions for this entity.
                        </div>
                      ) : (
                        selectedNode.mentions.map((mention, idx) => {
                          const sent = sentenceById.get(mention.sentenceId);
                          return (
                            <div
                              key={`${mention.sentenceId}-${mention.startChar}-${idx}`}
                              className="ev-quote-card"
                            >
                              {sent ? (
                                <p className="ev-quote-text">“{sent.text}”</p>
                              ) : (
                                <p className="ev-quote-text">
                                  Surface form: “{mention.surfaceForm}”
                                </p>
                              )}
                              <div className="ev-quote-footer">
                                <span
                                  className="mono-metric"
                                  style={{ fontSize: 10.5, color: 'var(--text-muted)' }}
                                >
                                  {mention.sourceId} · {mention.sentenceId} · chars{' '}
                                  {mention.startChar}–{mention.endChar}
                                </span>
                                <button
                                  type="button"
                                  className="ev-link-btn"
                                  onClick={() => {
                                    setActiveMentionIdx(idx);
                                    setActiveTab('source');
                                  }}
                                >
                                  Highlight
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              </>
            )}

            {selectedEdge && (
              <>
                <div className="ev-entity-header">
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <button
                      type="button"
                      className="filter-chip active"
                      onClick={() => selectNode(selectedEdge.source, true)}
                    >
                      {nodeById.get(selectedEdge.source)?.label ?? selectedEdge.source}
                    </button>
                    <span style={{ color: 'var(--text-muted)' }}>
                      {selectedEdge.directed ? '→' : '↔'}
                    </span>
                    <button
                      type="button"
                      className="filter-chip active"
                      onClick={() => selectNode(selectedEdge.target, true)}
                    >
                      {nodeById.get(selectedEdge.target)?.label ?? selectedEdge.target}
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
                    <span
                      className={`edge-predicate ${
                        selectedEdge.category === 'cooccurrence' ? 'cooc' : ''
                      }`}
                    >
                      {selectedEdge.relation}
                    </span>
                    <span className="badge-unverified">
                      <ShieldAlert size={11} />
                      {selectedEdge.verified ? 'Verified' : 'Unverified · NLP Extracted'}
                    </span>
                  </div>
                </div>

                {selectedEdge.category === 'cooccurrence' && (
                  <div className="ev-cooc-note">
                    <strong>Sentence Co-occurrence:</strong> These entities appeared in
                    the same sentence without a direct syntactic predicate. Do not treat
                    co-occurrence as a confirmed causal or factual claim.
                  </div>
                )}

                <div className="ev-metrics-grid">
                  <div className="ev-metric-tile">
                    <span className="metric-label">Category</span>
                    <span className="ev-metric-val" style={{ fontSize: 13.5 }}>
                      {selectedEdge.category}
                    </span>
                  </div>
                  <div className="ev-metric-tile">
                    <span className="metric-label">Confidence</span>
                    <span className="ev-metric-val">
                      {Math.round(selectedEdge.confidence * 100)}%
                    </span>
                  </div>
                  <div className="ev-metric-tile">
                    <span className="metric-label">Method</span>
                    <span className="ev-metric-val" style={{ fontSize: 12 }}>
                      {selectedEdge.extractionMethod}
                    </span>
                  </div>
                  <div className="ev-metric-tile">
                    <span className="metric-label">Evidence Count</span>
                    <span className="ev-metric-val">{selectedEdge.evidence.length}</span>
                  </div>
                </div>

                <div className="ev-section">
                  <div className="hud-section-head">
                    <span>Supporting Source Evidence ({selectedEdge.evidence.length})</span>
                  </div>

                  {selectedEdge.evidence.length === 0 ? (
                    <div className="source-empty-box">
                      No supporting source quotations were attached to this relationship.
                    </div>
                  ) : (
                    selectedEdge.evidence.map((ev, idx) => (
                      <div key={`${ev.sentenceId}-${idx}`} className="ev-quote-card">
                        <p className="ev-quote-text">“{ev.quote}”</p>
                        <div className="ev-quote-footer">
                          <span
                            className="mono-metric"
                            style={{ fontSize: 10.5, color: 'var(--text-muted)' }}
                          >
                            {ev.sourceId} · {ev.sentenceId} · chars {ev.startChar}–
                            {ev.endChar} · {Math.round(ev.confidence * 100)}%
                          </span>
                          <button
                            type="button"
                            className="ev-link-btn"
                            onClick={() => {
                              setActiveEvidenceIdx(idx);
                              setActiveTab('source');
                            }}
                          >
                            <BookOpen size={11} />
                            View in Source
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}

            {!selectedNode && !selectedEdge && (
              <div className="ev-section">
                <div className="ev-card">
                  <h3 style={{ fontSize: 15 }}>Evidence Explorer Ready</h3>
                  <p
                    style={{
                      fontSize: 13,
                      color: 'var(--text-secondary)',
                      margin: 0,
                      lineHeight: 1.55,
                    }}
                  >
                    Select any entity or relationship in Network 2D or Galaxy 3D to
                    inspect its centrality metrics, extraction method, unverified status,
                    and exact source quotations.
                  </p>
                </div>

                {graph.analytics.topHubs.length > 0 && (
                  <>
                    <div className="hud-section-head">
                      <span>Top Graph Hubs</span>
                    </div>
                    <div className="inspector-edge-list">
                      {graph.analytics.topHubs.map((hub) => {
                        const node = nodeById.get(hub.nodeId);
                        return (
                          <button
                            key={hub.nodeId}
                            type="button"
                            className="inspector-edge-item"
                            onClick={() => selectNode(hub.nodeId, true)}
                          >
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                width: '100%',
                              }}
                            >
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 7,
                                  fontWeight: 600,
                                  fontSize: 13,
                                }}
                              >
                                {node && (
                                  <span
                                    className="entity-dot"
                                    style={{ background: getEntityColor(node.type) }}
                                  />
                                )}
                                {hub.label}
                              </span>
                              <span
                                className="mono-metric"
                                style={{ fontSize: 11, color: 'var(--text-muted)' }}
                              >
                                deg {hub.degree} · PR {hub.pageRank.toFixed(3)}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}
          </>
        )}

        {/* TAB 2: SOURCE TEXT READER */}
        {activeTab === 'source' && (
          <div className="ev-section">
            {selectedNode && selectedNode.mentions.length > 1 && (
              <div className="filter-chip-grid">
                {selectedNode.mentions.map((m, idx) => (
                  <button
                    key={`${m.sentenceId}-${idx}`}
                    type="button"
                    className={`filter-chip ${idx === activeMentionIdx ? 'active' : ''}`}
                    onClick={() => setActiveMentionIdx(idx)}
                  >
                    Mention {idx + 1} ({m.sentenceId})
                  </button>
                ))}
              </div>
            )}

            {selectedEdge && selectedEdge.evidence.length > 1 && (
              <div className="filter-chip-grid">
                {selectedEdge.evidence.map((ev, idx) => (
                  <button
                    key={`${ev.sentenceId}-${idx}`}
                    type="button"
                    className={`filter-chip ${idx === activeEvidenceIdx ? 'active' : ''}`}
                    onClick={() => setActiveEvidenceIdx(idx)}
                  >
                    Evidence {idx + 1} ({ev.sentenceId})
                  </button>
                ))}
              </div>
            )}

            <SourceTextHighlighter
              source={sourceViewData.source}
              activeRange={sourceViewData.activeRange}
              mentionRanges={sourceViewData.mentionRanges}
              reducedMotion={reducedMotion}
            />
          </div>
        )}

        {/* TAB 3: SHORTEST-PATH EXPLORATION (/api/path) */}
        {activeTab === 'path' && (
          <div className="ev-section">
            <div className="ev-card">
              <div className="hud-section-head">
                <span>Backend Shortest-Path Engine</span>
                <span className="format-chip">POST /api/path</span>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="path-source-select">
                  <span>Starting Entity</span>
                </label>
                <select
                  id="path-source-select"
                  className="path-select"
                  value={pathSourceNodeId ?? ''}
                  onChange={(e) =>
                    setPathEndpoints(e.target.value || null, pathTargetNodeId)
                  }
                >
                  <option value="">Select start entity…</option>
                  {sortedNodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.label} ({n.type})
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', justifyContent: 'center' }}>
                <button
                  type="button"
                  className="icon-toggle-btn"
                  onClick={() =>
                    setPathEndpoints(pathTargetNodeId, pathSourceNodeId)
                  }
                  title="Swap source and target"
                >
                  <ArrowDownUp size={13} />
                  Swap
                </button>
              </div>

              <div className="field-group">
                <label className="field-label" htmlFor="path-target-select">
                  <span>Destination Entity</span>
                </label>
                <select
                  id="path-target-select"
                  className="path-select"
                  value={pathTargetNodeId ?? ''}
                  onChange={(e) =>
                    setPathEndpoints(pathSourceNodeId, e.target.value || null)
                  }
                >
                  <option value="">Select target entity…</option>
                  {sortedNodes.map((n) => (
                    <option key={n.id} value={n.id}>
                      {n.label} ({n.type})
                    </option>
                  ))}
                </select>
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ flex: 1, padding: '9px 14px', fontSize: 13 }}
                  disabled={
                    isComputingPath || !pathSourceNodeId || !pathTargetNodeId
                  }
                  onClick={() => void handleFindPath()}
                >
                  {isComputingPath ? (
                    <>
                      <Loader2 size={14} className="spin" />
                      Computing…
                    </>
                  ) : (
                    <>
                      <GitBranch size={14} />
                      Find Shortest Path
                    </>
                  )}
                </button>

                {(activePath || pathSourceNodeId || pathTargetNodeId) && (
                  <button
                    type="button"
                    className="btn-secondary"
                    style={{ padding: '9px 12px', fontSize: 13 }}
                    onClick={() => {
                      setPathError(null);
                      clearPath();
                    }}
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            {pathError && (
              <div className="error-banner" role="alert">
                <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                  <AlertCircle size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>{pathError}</span>
                </div>
              </div>
            )}

            {activePath && !activePath.found && (
              <div className="ev-cooc-note" role="status">
                <strong>No Path Found:</strong>{' '}
                {activePath.message ??
                  'No connecting sequence of relationships exists between these entities.'}
              </div>
            )}

            {activePath && activePath.found && (
              <div className="ev-section">
                <div className="ev-metrics-grid">
                  <div className="ev-metric-tile">
                    <span className="metric-label">Path Hops</span>
                    <span className="ev-metric-val">{activePath.hops}</span>
                  </div>
                  <div className="ev-metric-tile">
                    <span className="metric-label">Joint Confidence</span>
                    <span className="ev-metric-val">
                      {Math.round(activePath.totalConfidence * 100)}%
                    </span>
                  </div>
                </div>

                {activePath.hops === 0 ? (
                  <div className="ev-cooc-note">
                    Start and destination are the same entity (0 hops).
                  </div>
                ) : (
                  <div className="path-chain">
                    {activePath.edgeIds.map((edgeId, idx) => {
                      const edge = edgeById.get(edgeId);
                      const fromId = activePath.nodeIds[idx];
                      const toId = activePath.nodeIds[idx + 1];
                      return (
                        <div key={`${edgeId}-${idx}`} className="path-hop-card">
                          <div className="path-hop-row">
                            <span className="mono-metric" style={{ fontSize: 11, color: 'var(--accent-amber)' }}>
                              HOP {idx + 1}
                            </span>
                            {edge && (
                              <span
                                className={`edge-predicate ${
                                  edge.category === 'cooccurrence' ? 'cooc' : ''
                                }`}
                                style={{ fontSize: 10.5 }}
                              >
                                {edge.relation} · {Math.round(edge.confidence * 100)}%
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 13 }}>
                            <strong>{nodeById.get(fromId)?.label ?? fromId}</strong>{' '}
                            <span style={{ color: 'var(--text-muted)' }}>
                              {edge?.directed ? '→' : '↔'}
                            </span>{' '}
                            <strong>{nodeById.get(toId)?.label ?? toId}</strong>
                          </div>
                          {edge?.evidence[0] && (
                            <p className="relation-quote">
                              “{edge.evidence[0].quote}”
                            </p>
                          )}
                          {edge && (
                            <div>
                              <button
                                type="button"
                                className="ev-link-btn"
                                onClick={() => selectEdge(edge.id, true)}
                              >
                                Inspect Hop Evidence
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
        </motion.aside>
      )}
    </AnimatePresence>
  );
}
